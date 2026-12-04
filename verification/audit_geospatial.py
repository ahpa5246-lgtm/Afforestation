#!/usr/bin/env python3
"""Read-only City of Melbourne snapshot reconciliation and WGS84 ENU scale audit.

Run from the checkout: python3 verification/audit_geospatial.py
Compares the committed snapshot with today's publisher data, not a field survey.
"""
import argparse
from collections import Counter
import concurrent.futures
from datetime import datetime, timezone
import gzip
import hashlib
import json
import math
from pathlib import Path
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
SOURCES = {
    'buildings': ('2020-building-footprints', 'geo_shape'),
    'trees': ('trees-with-species-and-dimensions-urban-forest', 'geolocation'),
    'canopy': ('tree-canopies-2021-urban-forest', 'geo_shape'),
    'roads': ('road-corridors', 'geo_shape'),
}
API = 'https://data.melbourne.vic.gov.au/api/explore/v2.1/catalog/datasets'

def api(slug, path, **params):
    url = f'{API}/{slug}{path}?' + urllib.parse.urlencode(params)
    with urllib.request.urlopen(url, timeout=45) as r:
        return json.load(r)

def city_rows(slug, field, origin, half):
    lon, lat = origin
    lon_scale = 111320 * math.cos(math.radians(lat))
    a,b,c,d = lon-half/lon_scale,lat-half/111000,lon+half/lon_scale,lat+half/111000
    area = f'POLYGON(({a} {b},{c} {b},{c} {d},{a} {d},{a} {b}))'
    where = f"intersects({field}, geom'{area}')"
    # Filtered export is a single response; default-order offset paging
    # can repeat unseen records even while reporting the expected total.
    rows=api(slug,'/exports/json',where=where)
    if not isinstance(rows,list): raise RuntimeError(f'{slug} export returned unexpected object')
    return rows,api(slug,'')['metas']['default'].get('license')

def city_xy(lon,lat,origin, rounded=True):
    lo,la=origin
    result = ((lon-lo)*111320*math.cos(math.radians(la)), (la-lat)*111000)
    return tuple(round(x,2) for x in result) if rounded else result

def enu_converter(origin):
    """WGS84 ECEF at ellipsoid-height zero, then tangent-plane rotation per ESA."""
    semi_major = 6378137.
    flattening = 1/298.257223563
    e2 = 2*flattening - flattening**2
    def ecef(lon,lat):
        phi,lam=map(math.radians,(lat,lon))
        n=semi_major/math.sqrt(1-e2*math.sin(phi)**2)
        return (n*math.cos(phi)*math.cos(lam),n*math.cos(phi)*math.sin(lam),(1-e2)*n*math.sin(phi))
    xyz0=ecef(*origin)
    phi,lam=map(math.radians,(origin[1],origin[0]))
    def east_south(lon,lat):
        x,y,z=(p-q for p,q in zip(ecef(lon,lat),xyz0))
        return (-math.sin(lam)*x+math.cos(lam)*y,
                math.sin(phi)*math.cos(lam)*x+math.sin(phi)*math.sin(lam)*y-math.cos(phi)*z)
    return east_south

def canonical_ring(points):
    ring=tuple((x,y) for x,y in points)
    if len(ring)<4 or ring[0]!=ring[-1]:
        raise ValueError('Unclosed or degenerate source/local ring')
    ring=ring[:-1]
    # Normalise start vertex and winding, not vertices or geometric precision.
    # The minimum can repeat after two-decimal rounding.
    def rotate(seq):
        first=min(seq)
        return min((*seq[i:],*seq[:i]) for i,v in enumerate(seq) if v==first)
    return min(rotate(ring),rotate(ring[::-1]))

def poly_key(rings):
    outer,*holes=(canonical_ring(r) for r in rings)
    return outer,tuple(sorted(holes))

def feature_key(layer, feature):
    if layer=='trees':
        return (str(feature['id']), tuple(feature['p']), feature['name'], feature['species'], feature['dbh'])
    p=poly_key(feature['rings'])
    if layer=='buildings':return (p,str(feature['id']),feature['tier'],feature['h'],feature['base'])
    return p

def reconcile(data,layer):
    slug,field = SOURCES[layer]
    origin,half = data['origin'],data['half']
    rows,live_license = city_rows(slug,field,origin,half)
    observed = Counter(); published_positions=set()
    omitted_nonpositive_height=0; omitted_nonpolygon=0
    def xy(p):
        lon,lat=p[:2]
        published_positions.add((lon,lat))
        return city_xy(lon,lat,origin)
    for row in rows:
        if layer=='trees':
            v=row[field]
            observed[feature_key(layer,{'id':row['com_id'],'p':xy((v['lon'],v['lat'])),
                        'name':row.get('common_name'),'species':row.get('scientific_name'),
                        'dbh':row.get('diameter_breast_height')})]+=1
            continue
        geo=row[field].get('geometry',row[field])
        if geo['type'] not in ('Polygon','MultiPolygon'):
            omitted_nonpolygon+=1
            continue
        polys=[geo['coordinates']] if geo['type']=='Polygon' else geo['coordinates']
        for polygon in polys:
            if layer=='buildings' and (row.get('footprint_extrusion') is None or row['footprint_extrusion']<=0):
                omitted_nonpositive_height+=1
                continue
            f={'rings':[[xy(p) for p in ring] for ring in polygon]}
            if layer=='buildings':
                f.update(id=row['structure_id'],tier=row['tier'],h=row['footprint_extrusion'],base=row['footprint_min_elevation'])
            observed[feature_key(layer,f)]+=1
    local=Counter(feature_key(layer,item) for item in data[layer])
    diff_live=observed-local
    diff_local=local-observed
    enu=enu_converter(origin)
    delta=[]
    delta_outside=[]
    for lon,lat in published_positions:
        p=city_xy(lon,lat,origin,rounded=False)
        error=math.dist(enu(lon,lat),p)
        (delta if max(map(abs,p))<=half else delta_outside).append(error)
    def stat(v):
        if not v:return None
        return {'vertices_or_tree_points':len(v),'max_m':round(max(v),5),'rmse_m':round(math.sqrt(sum(x*x for x in v)/len(v)),5)}
    return {
        'dataset': slug,'city_api_rows':len(rows),'committed_source_rows':data['sources'][layer]['sourceRows'],
        'license_publisher':live_license,'license_snapshot':data['sources'][layer]['license'],
        'geometry_and_retained_attributes_matches':sum((local&observed).values()),
        'snapshot_features':len(data[layer]),'publisher_normalized_features':sum(observed.values()),
        'publisher_only':sum(diff_live.values()),'snapshot_only':sum(diff_local.values()),
        'omitted_nonpolygon_rows':omitted_nonpolygon,'omitted_nonpositive_building_polygons':omitted_nonpositive_height,
        'local_projection_vs_wgs84_enu_inside_pilot':stat(delta),
        'local_projection_vs_wgs84_enu_outside_pilot':stat(delta_outside),
    }

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--snapshot',type=Path,default=ROOT/'data'/'carlton.json.gz')
    args=p.parse_args()
    blob=args.snapshot.read_bytes()
    d=json.loads(gzip.decompress(blob))
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
        checks=dict(zip(SOURCES,executor.map(lambda layer:reconcile(d,layer),SOURCES)))
    # Building render offsets are derived from a local 2020-footprint baseline, not surveyed terrain.
    bases=sorted(b['base'] for b in d['buildings'] if b['tier']==1 and b['base'] is not None)
    baseline=bases[len(bases)//2]
    offset_matches=sum(b['y']==round(max(0,(b['base'] if b['base'] is not None else baseline)-baseline),2) for b in d['buildings'])
    out=dict(scope='Publisher reconciliation and coordinate approximation audit only; no onsite survey or field measurements.',
             checked_utc=datetime.now(timezone.utc).isoformat(timespec='seconds'), snapshot_date=d['accessed'],
             snapshot_sha256=hashlib.sha256(blob).hexdigest(),
             geometries_and_attributes_total_matches=sum(v['geometry_and_retained_attributes_matches'] for v in checks.values()),
             snapshot_total_features=sum(v['snapshot_features'] for v in checks.values()),
             building_visual_offsets=dict(matches=offset_matches,features=len(d['buildings']),baseline_m=baseline),layers=checks)
    print(json.dumps(out,indent=2))
    return int(offset_matches!=len(d['buildings']) or any(
        v['publisher_only'] or v['snapshot_only'] or v['license_publisher']!=v['license_snapshot']
        or v['city_api_rows']!=v['committed_source_rows'] for v in checks.values()))
if __name__=='__main__':
    raise SystemExit(main())
