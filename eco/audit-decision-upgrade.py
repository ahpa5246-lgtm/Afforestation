#!/usr/bin/env python3
"""Replay original and improved decisions over deterministic, specified caps."""
import logging,json
logging.disable(logging.CRITICAL)
import decision, strategy as legacy, thermal
import solweig,numpy,shapely,rasterio

def concise(result):
    row=result['result'][result['best']]
    return dict(chosen=result['best'],picks=row['picks'],costAUD=row['cost'],waterLWeek=row['water'],score=row['score'],method=result['method'],evaluatedSingleTreeLayouts=result.get('evaluatedSingleTreeLayouts',0),cases={w:{k:case[k] for k in ['mean','above','severe','spatial'] if k in case} for w,case in row['cases'].items()})
report=[]
for budget,water in [(0,900),(750,110),(850,155),(8000,900)]:
    old=legacy.strategy(budget,water,'mixed','heat',{})
    new=decision.strategy(budget,water,'mixed','heat',{})
    report.append(dict(budgetAUD=budget,waterLWeek=water,old=concise(old),new=concise(new),baseline={w:{k:case[k] for k in ['mean','above','severe']} for w,case in new['result']['existing']['cases'].items()}))
print(json.dumps(dict(engine=solweig.__version__,numpy=numpy.__version__,shapely=shapely.__version__,rasterio=rasterio.__version__,scope='Two fixed SOLWEIG thermal scenarios with modeled profiles/geometry; no field measured tree benefit.',forcing=thermal.CASES,areaM2=len(thermal.POINTS)*thermal.CELL**2,cells=len(thermal.POINTS),eligibleSites=len(thermal.ELIGIBLE),scoreDefinition='Dimensionless project objective: averaged (0.55 * strong heat threshold relief fraction + 0.45 * very strong threshold relief fraction + 0.01 * mean UTCI relief) across two scenarios.',results=report),indent=2))
