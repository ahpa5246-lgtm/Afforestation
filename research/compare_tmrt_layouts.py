#!/usr/bin/env python3
"""TreePlanter-inspired algorithm comparison on a common Carlton mask.

Not TreePlanter software or replication of its Gothenburg dataset. Source
paper: https://doi.org/10.5194/gmd-15-1107-2022. No GPL code copied.
All methods query identical full SOLWEIG mean Tmrt (rather than TreePlanter's
own approximate additive shade-relief raster objective).
"""
from functools import lru_cache
from itertools import combinations
import json
import math

def compare_algorithms(singles,valid_pairs,evaluate):
    """Maximize score over exactly two compatible sites. Each algorithm
    has its own query counter; underlying evaluator may share cached physics."""
    singles=sorted(singles); valid_pairs=sorted(valid_pairs)
    if not valid_pairs:raise ValueError('No feasible pair')
    compatible=set(valid_pairs)
    eligible=[s for s in singles if any(s[0] in p for p in valid_pairs)]
    def counter():
        seen={}
        def score(p):
            if p not in seen:seen[p]=evaluate(p)
            return seen[p]
        def report(p):
            return {'picks':p,'score':score(p),'uniqueLayoutsEvaluated':len(seen)}
        return score,report
    def best(pool,score):
        return max(pool,key=lambda p:(score(p),tuple(-x for x in p)))
    def static(score):
        first=best(eligible,score)[0]
        second=best([s for s in eligible if tuple(sorted((first,s[0]))) in compatible],score)[0]
        return tuple(sorted((first,second)))
    def dynamic(score):
        first=best(eligible,score)[0]
        return best([p for p in valid_pairs if first in p],score)
    results={}
    s,report=counter();p=static(s);results['staticGreedy']=report(p)
    s,report=counter();p=dynamic(s);results['dynamicGreedy']=report(p)
    s,report=counter()
    # Static start, plus deterministic first/middle/last feasible pair.
    starts=sorted(set([static(s),valid_pairs[0],valid_pairs[len(valid_pairs)//2],valid_pairs[-1]]))
    peaks=[]
    for p in starts:
        while True:
            neighbours=[q for q in valid_pairs if q!=p and len(set(q)&set(p))==1]
            nxt=best([p,*neighbours],s)
            if s(nxt)<=s(p)+1e-12:break
            p=nxt
        peaks.append(p)
    p=best(peaks,s);results['hillClimb']=report(p);results['hillClimb']['starts']=starts
    s,report=counter();p=best(valid_pairs,s);results['exact']=report(p)
    return results

def main():
    from datetime import datetime,timedelta
    from pathlib import Path
    import runpy
    import tempfile
    import logging
    import sys
    import numpy as np
    import thermal
    logging.disable(logging.CRITICAL)
    # Reuse reproducibility checks but no archive data/model calling.
    audit=runpy.run_path(str(Path(__file__).with_name('replay-argyle-weather.py')))
    audit['verify_sources']()
    profile=1;sites=sorted(tuple(map(int,k.split(','))) for k in thermal.ELIGIBLE)
    candidates=[(*site,profile) for site in sites]
    valid=[]
    for pair in combinations(range(len(candidates)),2):
        try:thermal.validate_plan([list(candidates[i]) for i in pair],1500,220)
        except ValueError:continue
        valid.append(pair)
    assert len(sites)==11 and len(valid)>0
    by_layout={}
    @lru_cache(None)
    def mean_tmrt(case,picks):
        spec=thermal.CASES[case];surface=thermal.prepared_surface(picks)
        hour=datetime.fromisoformat(spec['date'])+timedelta(hours=spec['hour'],seconds=30)
        weather=thermal.solweig.Weather(hour,spec['air'],spec['rh'],spec['solar'],spec['wind'],timestep_minutes=1)
        lon,lat=thermal.SITE['origin']
        with tempfile.TemporaryDirectory(prefix='carlton-tmrt-') as out:
            summary=thermal.solweig.calculate(surface,weather,thermal.solweig.Location(lat,lon,25,10),output_dir=out,conifer=True)
            grid=summary.tmrt_mean[thermal.ROWS,thermal.COLS].copy()
        if not np.isfinite(grid).all():raise ValueError('Non-finite radiant temperature')
        return float(np.mean(grid,dtype=np.float64))
    baseline={case:mean_tmrt(case,()) for case in ('hot','warm')}
    @lru_cache(None)
    def evaluate(ids):
        picks,cost,water=thermal.validate_plan([list(candidates[i]) for i in ids],1500,220)
        results={case:mean_tmrt(case,picks) for case in baseline}
        relief=sum(baseline[c]-results[c] for c in baseline)/len(baseline)
        by_layout[ids]={'picks':[list(p) for p in picks],'meanTmrt':results,'meanReductionC':relief,'costAUD':cost,'waterLWeek':water}
        return relief
    comparison=compare_algorithms([(i,) for i in range(len(sites))],valid,evaluate)
    for row in comparison.values():
        row['siteIndices']=row.pop('picks');row['result']=by_layout[row['siteIndices']]
    print(json.dumps({'baseCommit':audit['GIT_COMMIT'],'engine':'SOLWEIG '+thermal.solweig.__version__,'scope':'TreePlanter-inspired search benchmark, not published software/data reproduction. Fixed 2 Medium crowns, 11 candidates, all compatible pairs, identical 3036 sampled cells and two original fictional weather presets. Objective average Tmrt reduction over cells and both presets; no tree heat benefit measured. Solver geometry and weather are model assumptions.','paper':'https://doi.org/10.5194/gmd-15-1107-2022','officialDataset':'https://doi.org/10.5281/zenodo.4616770','officialDatasetAccess':'HTTP 403 from official record API and ZIP in this environment; not reproduced','candidateSites':sites,'feasiblePairs':len(valid),'areaM2':len(thermal.POINTS)*thermal.CELL**2,'baselineTmrt':baseline,'algorithms':comparison,'evaluations':[dict(siteIndices=k,**v) for k,v in sorted(by_layout.items())]},indent=2,allow_nan=False))
if __name__=='__main__':main()
