#!/usr/bin/env python3
"""Exploratory replay of archive rows using nominal ATMOS 41 units.

No raw archive data is bundled; download the two predefined narrow windows
from the City API on demand or use a private local cache. Data provenance
is incomplete; derived results must not be labelled a calibrated field test.
Run from the pinned thermal-validation checkout or set PYTHONPATH=eco.
"""
import argparse
import hashlib
import itertools
import json
import logging
import math
import os
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
import numpy as np
import thermal
import strategy
import decision

BASE='https://data.melbourne.vic.gov.au/api/explore/v2.1/catalog/datasets/meshed-sensor-type-1/records'
DATES=('2024-01-15','2024-02-15')
DEVICE='atmos41-32fc'
AEST=timezone(timedelta(hours=10))
CAPS=(750,110)
COLS='device_id,time,solar,windspeed,winddirection,relativehumidity,airtemp,vapourpressure,atmosphericpressure,lat_long,sensor_name'
GIT_COMMIT='18a254981ff40b081b63bcfb6769cbcd10149292'
SOURCE_BLOBS={'eco/thermal.py':'a45ed6a5bc429884d4ac50ee69da3bf6460ed538','eco/strategy.py':'f78a3988aebcb4dbf4fcf1f0b0e6a0dbe689691b','eco/decision.py':'20f32203225a0fae2896c82fd80213780ae28050','eco/eligible.json':'90020d5e14a750ccd2ed68cf4e2ff545f7fd89de','eco/footpaths.json':'2cf17723f8a90e7037e83a8b370d0e100e07434f','eco/cases.json':'3d4fb2226b4e6671a6f92c48173ec7f8f5a5894b','data/carlton.json.gz':'d3b169c43c5bdf3a556d7695c34da6d20838f67f'}
def blob(data):return hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()
def verify_sources():
    for file,digest in SOURCE_BLOBS.items():
        if blob((thermal.ROOT/file).read_bytes())!=digest:
            raise RuntimeError(f'Base source differs from pinned audit: {file}')

def url(day):
    return BASE+'?'+urllib.parse.urlencode({'select':COLS,'where':f'time >= "{day}T02:00:00+00:00" AND time < "{day}T04:00:00+00:00"','order_by':'time asc','limit':100})
def fetch(day,cache):
    if cache:
        data=json.loads((Path(cache)/f'{day}.json').read_text())
    else:
        with urllib.request.urlopen(url(day),timeout=60) as f:data=json.load(f)
    if len(data['results'])!=data['total_count'] or not data['results']:raise ValueError('Incomplete archive response')
    return data['results']
def clean(rows,day):
    unique={}
    for r in rows:
        try:
            ts=datetime.fromisoformat(r['time'])
            if ts.tzinfo is None or ts.date().isoformat()!=day or not 2<=ts.hour<4 or r['device_id']!=DEVICE:continue
            t,rh,wind,solar,vap,pressure=(float(r[f]) for f in ('airtemp','relativehumidity','windspeed','solar','vapourpressure','atmosphericpressure'))
            if not all(math.isfinite(x) for x in (t,rh,wind,solar,vap,pressure)):continue
            if not (-20<=t<=55 and 0<=rh<=100 and .5<=wind<=20 and 0<=solar<=1400 and 85<=pressure<=110):continue
            # Cross-check nominal units by physical water-vapour consistency,
            # not evidence that the logger definitely used these units.
            vap_expected=.6108*math.exp(17.27*t/(237.3+t))*rh/100
            if abs(vap-vap_expected)>.2:continue
            if ts in unique and unique[ts]!=r:raise ValueError('Conflicting duplicate times')
            unique[ts]=r
        except (KeyError,TypeError):continue
    if not unique:raise ValueError('No complete plausible archive row')
    return sorted(unique.items())
def case_from_row(ts,r,wind_multiplier=1):
    local=ts.astimezone(AEST)
    # thermal.solve() adds 30 s; adjust so the solver's time is the archive timestamp.
    sec=local.hour*3600+local.minute*60+local.second+local.microsecond/1e6
    return dict(date=local.date().isoformat(),hour=(sec-30)/3600,air=float(r['airtemp']),rh=float(r['relativehumidity']),solar=float(r['solar']),wind=float(r['windspeed'])*wind_multiplier,label='Exploratory archive input; nominal units, wind height unknown')
def compare(base,after):
    n=len(base)*thermal.CELL**2
    bm=thermal.metrics(base);am=thermal.metrics(after)
    diag=decision.spatial_diagnostics(base,after)
    # Same published project objective; use exact grid mean instead of its rounded display value.
    relief=(.55*(bm['above']-am['above'])+.45*(bm['severe']-am['severe']))/n-.01*diag['meanChangeC']
    return {'score':relief,'meanUTCI':float(np.mean(after)),'strongM2':am['above'],'veryStrongM2':am['severe'],'nonworsening':diag['meanChangeC']<=0 and am['above']<=bm['above'] and am['severe']<=bm['severe'],**diag}
def select_rank(rows):
    safe=[r for r in rows if r['nonworsening'] and r['score']>0]
    return sorted(safe,key=lambda r:(-r['score'],r['water'],r['cost'],r['pick']))
def run_case(name,picks):
    base=thermal.solve(name,())
    rows=[]
    for p in picks:
        (plan,cost,water)=thermal.validate_plan([list(p)],*CAPS)
        rows.append(dict(pick=list(p),cost=cost,water=water,**compare(base,thermal.solve(name,plan))))
    return {'baseline':dict(meanUTCI=float(np.mean(base)),strongM2=thermal.metrics(base)['above'],veryStrongM2=thermal.metrics(base)['severe']),'rows':rows,'rankedSafe':[(r['pick'],r['score']) for r in select_rank(rows)]}
def combined(cases):
    joined=[]
    for items in zip(*(c['rows'] for c in cases)):
        assert all(row['pick']==items[0]['pick'] for row in items)
        joined.append(dict(pick=items[0]['pick'],cost=items[0]['cost'],water=items[0]['water'],score=sum(r['score'] for r in items)/len(items),nonworsening=all(r['nonworsening'] for r in items)))
    return {'best':select_rank(joined)[0] if select_rank(joined) else None,'rows':joined,'rankedSafe':[(r['pick'],r['score']) for r in select_rank(joined)]}
def main():
    parser=argparse.ArgumentParser();parser.add_argument('--private-cache');args=parser.parse_args()
    verify_sources(); logging.disable(logging.CRITICAL)
    picks=[p for p in strategy.CANDIDATES if thermal.PROFILES[p[2]][2]<=CAPS[0] and thermal.PROFILES[p[2]][3]<=CAPS[1]]
    assert len(picks)==22 and CAPS[0]<960 and CAPS[1]<140
    cases={}; provenance={}
    for d in DATES:
        rows=fetch(d,args.private_cache);valid=clean(rows,d)
        target=datetime.fromisoformat(d+'T02:30:00+00:00')
        # The two fixed windows and nearest-02:30 primary rule were chosen
        # before archive retrieval or simulation. Brightest and scaled wind
        # are secondary within-window stress checks, never field validation.
        central=min(valid,key=lambda item:(abs((item[0]-target).total_seconds()),item[0]))
        bright=max(valid,key=lambda item:(float(item[1]['solar']),-item[0].timestamp()))
        for suffix,pair,multiplier in [('primary',central,1),('brightest',bright,1),('wind150',central,1.5)]:
            label=f'{d}:{suffix}'
            ts,r=pair;thermal.CASES[label]=case_from_row(ts,r,multiplier)
            cases[label]=None
            provenance[label]={'queryURL':url(d),'device':r['device_id'],'timeUTC':ts.isoformat(),'sourceRows':len(rows),'plausibleRows':len(valid),'windMultiplierAssumption':multiplier,'inputPolicy':suffix}
    for name in ['hot','warm',*cases]:
        print('Running '+name,file=sys.stderr,flush=True)
        cases[name]=run_case(name,picks) # each case tests all 22 single trees plus no planting
    primary=combined([cases[d+':primary'] for d in DATES]);bright=combined([cases[d+':brightest'] for d in DATES]);wind=combined([cases[d+':wind150'] for d in DATES]);preset=combined([cases['hot'],cases['warm']])
    result={'baseCommit':GIT_COMMIT,'sourceBlobHashes':SOURCE_BLOBS,'solver':thermal.solweig.__version__,'areaM2':len(thermal.POINTS)*thermal.CELL**2,'candidateSites':len(thermal.ELIGIBLE),'feasibleSingleTreeLayouts':len(picks),'resourceCapsAUDLPerWeek':list(CAPS),'provenance':provenance,'cautions':['Raw City archive unit/height/siting/aggregation/calibration and redistribution metadata absent. DataVic says other-open without licence URL. No raw records included. Nominal ATMOS 41 units are assumed; vapour-pressure consistency only supports plausibility. Results are sensitivity simulations, not a validated measurement replay.','Geometry and profiles are pinned later municipal data and assumptions, not the measured date landscape; no measured UTCI, Tmrt, tree cooling or field suitability.','Wind multiplier 1.5 is an arbitrary sensitivity stress test, not an estimated height conversion.','Same SOLWEIG engine, not independent validation of thermal physics.'], 'objective':'(0.55*strong area relief + 0.45*very strong area relief)/sampled area + 0.01*unrounded mean UTCI relief. Require no mean or total threshold area worsening in each included case.', 'cases':cases,'combined':{'presets':preset,'primary':primary,'brightest':bright,'wind150':wind}}
    print(json.dumps(result,indent=2,allow_nan=False))
if __name__=='__main__':main()
