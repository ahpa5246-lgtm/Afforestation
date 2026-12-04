#!/usr/bin/env python3
"""Independent reference and constraint audit; see verification/README.md."""
import argparse
from collections import Counter
from datetime import date
import gzip
import hashlib
import itertools
import json
import math
from pathlib import Path
import subprocess
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "carlton.json.gz"

def finite(value):
    return isinstance(value, (int, float)) and math.isfinite(value)

def inside(point, rings):
    """Winding-number independent of the browser's odd/even ray test."""
    def winding(ring):
        score=0
        x,y=point
        for (a,b),(c,d) in zip(ring,ring[1:]):
            cross=(c-a)*(y-b)-(x-a)*(d-b)
            if b<=y<d and cross>0: score+=1
            if d<=y<b and cross<0: score-=1
        return score!=0
    return winding(rings[0]) and not any(map(winding,rings[1:]))

def check_data(d):
    layers=("buildings","trees","canopy","roads")
    assert set(d["sources"])=={"buildings","trees","canopy","roads"}
    assert d["half"]==280 and len(d["origin"])==2
    date.fromisoformat(d["accessed"])
    duplicate_tree_ids=len(d["trees"])-len(set(r["id"] for r in d["trees"]))
    assert duplicate_tree_ids==0
    assert all(all(finite(v) and abs(v)<=d["half"]+.25 for v in t["p"]) for t in d["trees"])
    assert all(finite(r["h"]) and r["h"]>0 for r in d["buildings"])
    for layer in (key for key in layers if key in d):
        meta=d["sources"][layer]
        assert d[layer] and meta["sourceRows"]>0 and meta["license"]=="CC BY"
        assert meta["url"].startswith("https://data.melbourne.vic.gov.au/")
        if layer=="trees": continue
        for item in d[layer]:
            assert item["rings"]
            for ring in item["rings"]:
                assert len(ring)>=4 and ring[0]==ring[-1]
                assert all(len(p)==2 and all(map(finite,p)) for p in ring)
    return {"sha256":hashlib.sha256(DATA.read_bytes()).hexdigest(),"snapshot_date":d["accessed"],
            "source_rows":{k:s["sourceRows"] for k,s in d["sources"].items()},
            "features":{k:len(d[k]) for k in d["sources"]},"duplicate_tree_ids":duplicate_tree_ids}

def conflicts(a,b):
    return a["i"]==b["i"] or math.dist(a["p"],b["p"]) < max(8,(a["profile"]["radius"]+b["profile"]["radius"])*.85)

def area(options):
    return 4*len(set().union(*(set(q["covers"]) for q in options)))

def sum_profile(options,key):
    return sum(q["profile"][key] for q in options)

def subset_check(options,budget,water,n_sites=6):
    groups={}
    for q in options:
        groups.setdefault(q["i"],[None]).append(q)
    groups=list(groups.values())[:n_sites]
    if not groups: raise ValueError("selected benchmark has no sites")
    best, ok, total=0,0,0
    for choice in itertools.product(*groups):
        total+=1
        selected=[q for q in choice if q is not None]
        if sum_profile(selected,"cost")>budget or sum_profile(selected,"water")>water or any(conflicts(x,y) for x,y in itertools.combinations(selected,2)):
            continue
        ok+=1
        best=max(best,area(selected))
    return {"sites":len(groups),"assignments":total,"feasible":ok,"maximum_m2":best}

def audit_live_sources(d):
    # Query publisher records by independently sampled identifiers, rather
    # than ingesting the district again. Remote records can legitimately change.
    host="https://data.melbourne.vic.gov.au/api/explore/v2.1/catalog/datasets/"
    lon,lat=d["origin"]
    lon_scale=111320*math.cos(math.radians(lat))
    def get(slug,where):
        url=host+slug+"/records?"+urllib.parse.urlencode({"where":where,"limit":100})
        with urllib.request.urlopen(url,timeout=45) as r:
            return json.load(r)["results"]
    def ids_clause(field,items):
        ids=sorted(set(str(x["id"]) for x in items if x["id"] is not None))
        if not all(k.isdigit() for k in ids): raise ValueError("Invalid source ID")
        return " OR ".join(f"{field}='{k}'" for k in ids)
    trees=sorted(d["trees"],key=lambda t:str(t["id"]))[::83]
    records={str(r["com_id"]):r for r in get("trees-with-species-and-dimensions-urban-forest",ids_clause("com_id",trees))}
    errors=[]; species_matches=0
    for t in trees:
        r=records.get(str(t["id"]))
        if not r: continue
        loc=r["geolocation"]
        local=[(loc["lon"]-lon)*lon_scale,(lat-loc["lat"])*111000]
        errors.append(math.dist(t["p"],local))
        species_matches+=r.get("scientific_name")==t.get("species")
    buildings=sorted((b for b in d["buildings"] if b["id"] and b["tier"]==1),key=lambda b:str(b["id"]))[::79]
    records=get("2020-building-footprints",ids_clause("structure_id",buildings))
    building_matches=sum(any(str(r["structure_id"])==str(b["id"]) and r["tier"]==b["tier"] and
                              r["footprint_extrusion"]==b["h"] for r in records) for b in buildings)
    return {"checked_live_utc_date":date.today().isoformat(),
            "trees_sampled":len(trees),"trees_found":len(errors),"species_match":species_matches,
            "trees_within_0_05_m_of_projected_source":sum(e<=.05 for e in errors),
            "max_projected_coordinate_delta_m":round(max(errors),5) if errors else None,
            "building_records_sampled":len(buildings),"building_id_tier_height_matches":building_matches,
            "scope":"Consistency with a publisher sample, not independent ground survey or currentness proof."}

def check_plans(d,s):
    opts=s["options"]
    by_key={(q["i"],q["k"]):q for q in opts}
    assert len(by_key)==len(opts)
    points, shade=s["study"]["points"],s["study"]["shaded"]
    assert len(points)==len(shade) and 0<sum(shade)<len(points)
    for q in opts:
        p=q["p"]
        assert all(not inside(p,r["rings"]) for k in ("buildings","roads","canopy") for r in d[k])
        assert all(math.dist(p,r["p"])>=4-1e-8 for r in d["trees"])
        # Independently recalculate disk membership including exclusion of baseline shade.
        expected={i for i,c in enumerate(points) if not shade[i] and math.dist(c,q["c"])<=q["profile"]["radius"]}
        assert set(q["covers"])==expected, (q["i"],q["k"])
    for k in ("greedy","uniform","mediumGreedy"):
        declared=s[k]
        selected=[by_key[tuple(p)] for p in declared["picks"]]
        assert sum_profile(selected,"cost")==declared["cost"]<=s["budget"]
        assert sum_profile(selected,"water")==declared["water"]<=s["water"]
        assert area(selected)==declared["area"]
        assert not any(conflicts(a,b) for a,b in itertools.combinations(selected,2))
    return {"asset_model_options_checked":len(opts),"candidate_sites":len(s["study"]["candidates"]),"sample_points":len(points),
            "greedy_m2":s["greedy"]["area"],"uniform_m2":s["uniform"]["area"],"equal_profile_greedy_m2":s["mediumGreedy"]["area"],
            "small_exhaustive":subset_check(opts,s["budget"],s["water"])}

def solve_full(s,max_seconds):
    # Independently formulate maximum unique coverage as a binary MILP:
    # x = choose option, y = cover cell. y can only be one when at least one
    # chosen tree covers it. Costs, water and spacing restrict x.
    import numpy as np
    import scipy
    from scipy.optimize import milp, Bounds, LinearConstraint
    from scipy.sparse import coo_matrix
    opts=s["options"]
    cover={}
    for index,q in enumerate(opts):
        for cell in q["covers"]:
            cover.setdefault(cell,[]).append(index)
    n=len(opts)
    total=n+len(cover)
    row_ids=[]; col_ids=[]; vals=[]; ub=[]
    def push(row,limit):
        for col,val in row:
            row_ids.append(len(ub)); col_ids.append(col); vals.append(val)
        ub.append(limit)
    for key,limit in [("cost",s["budget"]),("water",s["water"])]:
        push([(i,q["profile"][key]) for i,q in enumerate(opts)],limit)
    for i,j in itertools.combinations(range(n),2):
        if conflicts(opts[i],opts[j]):push([(i,1),(j,1)],1)
    for i,ids in enumerate(cover.values(),n):
        push([(i,1)]+[(j,-1) for j in ids],0)
    matrix=coo_matrix((vals,(row_ids,col_ids)),shape=(len(ub),total)).tocsc()
    objective=np.array([0.]*n+[-1.]*len(cover))
    result=milp(objective,integrality=np.ones(total),bounds=Bounds(0,1),
                constraints=LinearConstraint(matrix,-np.inf,ub),
                options={"time_limit":max_seconds})
    if result.x is None:
        return {"scipy_version":scipy.__version__,"status":int(result.status),"certified_optimum":False,"message":result.message}
    picks=[q for i,q in enumerate(opts) if result.x[i]>.5]
    assert area(picks)>=s["greedy"]["area"]
    assert sum_profile(picks,"cost")<=s["budget"] and sum_profile(picks,"water")<=s["water"]
    assert not any(conflicts(a,b) for a,b in itertools.combinations(picks,2))
    return {"scipy_version":scipy.__version__,"status":int(result.status),"certified_optimum":bool(result.success),
            "best_feasible_m2":area(picks),"best_upper_bound_m2":round(-result.mip_dual_bound*4,4),"gap":float(result.mip_gap),
            "greedy_m2":s["greedy"]["area"]}

def spa_comparison(inputs,origin):
    import pandas as pd
    import pvlib
    lon,lat=origin
    reference=pvlib.solarposition.spa_python(pd.DatetimeIndex(pd.to_datetime([r["time"] for r in inputs],utc=True)),
                                              lat,lon,altitude=30,pressure=0,delta_t=69)
    all_hours=[]
    daytime=[]
    for row,(_,ref) in zip(inputs,reference.iterrows()):
        el,az=float(ref["elevation"]),float(ref["azimuth"])
        errors=[abs(row["elevation"]-el),abs((row["azimuth"]-az+180)%360-180)]
        all_hours.append(errors)
        if el>=10: daytime.append(errors)
    def summarize(values):
        return {"n":len(values),**{f"{name}_{metric}_degrees":round(calc([x[i] for x in values]),5)
                    for i,name in enumerate(("elevation","azimuth")) for metric,calc in
                    [("max",max),("rmse",lambda v:math.sqrt(sum(x*x for x in v)/len(v)))]}}
    return {"pvlib_version":pvlib.__version__,"geometric_no_refraction":True,"delta_t_seconds":69,
            "all_hours":summarize(all_hours),"elevation_at_least_10_degrees":summarize(daytime)}

def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--references",action="store_true",help="Run pvlib reference comparison and scipy full-scenario oracle")
    cli.add_argument("--solver-seconds",type=float,default=30)
    cli.add_argument("--live-source",action="store_true",help="Read a small City of Melbourne source sample")
    cli.add_argument("--output",type=Path)
    args=cli.parse_args()
    d=json.loads(gzip.decompress(DATA.read_bytes()))
    input=json.loads(subprocess.check_output(["node","verification/probe.mjs"],cwd=ROOT,text=True))
    fixture=input["fixture"]
    # For a 10 m prism and 45 degree sun due west, point samples out to x=10
    # are shaded, excluding the footprint itself (the probe already omits it).
    expected=[(-14<=x<=10 and -12<=z<0) for x,z in fixture["points"]]
    # The south boundary is analytically ambiguous with ring-edge conventions;
    # omit exact-edge cells in a centre-sampling test.
    stable=[i for i,(x,z) in enumerate(fixture["points"]) if x not in (-14,0,10) and z not in (-12,0)]
    assert stable and all(expected[i]==fixture["shaded"][i] for i in stable)
    report={"scope":"Software / model verification only. No field measurements or physical planting trials.",
            "dataset":check_data(d),"controlled_geometry":{"interior_or_exterior_points_checked":len(stable),
            "sampled_shade_matches_expected":True},"scenario":check_plans(d,input["scenario"])}
    if args.live_source: report["publisher_spot_check"]=audit_live_sources(d)
    if args.references:
        report["solar_reference"]=spa_comparison(input["sunSample"],input["origin"])
        report["integer_oracle"]=solve_full(input["scenario"],args.solver_seconds)
    else:
        report["solar_reference"]="NOT RUN: use --references"
        report["integer_oracle"]="NOT RUN: use --references"
    output=json.dumps(report,indent=2)+"\n"
    if args.output: args.output.write_text(output)
    print(output,end="")

if __name__=="__main__":
    main()
