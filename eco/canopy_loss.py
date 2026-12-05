"""Controlled loss of mapped canopy cells; not a tree inventory or health forecast."""
from datetime import datetime, timedelta
from functools import lru_cache
from tempfile import TemporaryDirectory

import numpy as np
import solweig

from thermal import (CASES, CELL, CDSM, COLS, DEM, DSM, LIMIT, POINTS, ROWS,
                     SEVERE, SITE, XX, ZZ, metrics, solve)

PATTERNS = {'square': (0, -23), 'east': (70, -24)}
CELL_AREA = CELL**2

def removal(percent, pattern):
    if type(percent) is not int or not 0 <= percent <= 100 or not isinstance(pattern, str) or pattern not in PATTERNS:
        raise ValueError('Invalid canopy loss or spatial pattern')
    affected = np.zeros(CDSM.shape, dtype=bool)
    eligible = np.flatnonzero(CDSM.ravel() > 0)
    n = (len(eligible)*percent + 50)//100
    x,z = PATTERNS[pattern]
    distance = ((XX-x)**2 + (ZZ-z)**2).ravel()
    ranked = eligible[np.argsort(distance[eligible], kind='stable')]
    affected.ravel()[ranked[:n]] = True
    return affected

@lru_cache(maxsize=12)
def changed_grid(case, percent, pattern):
    if percent == 0:
        return solve(case, ())
    lost = removal(percent, pattern)
    cdsm = np.where(lost, 0, CDSM).astype(CDSM.dtype)
    surface = solweig.SurfaceData.prepare(dsm=DSM.copy(), dem=DEM.copy(), cdsm=cdsm,
                                          pixel_size=CELL, smooth_quantized_dem=False)
    s = CASES[case]
    hour = datetime.fromisoformat(s['date']) + timedelta(hours=s['hour'], seconds=30)
    forcing = solweig.Weather(hour, s['air'], s['rh'], s['solar'], s['wind'], timestep_minutes=1)
    lon,lat = SITE['origin']
    with TemporaryDirectory(prefix='verdantiq-canopy-') as out:
        result = solweig.calculate(surface, forcing, solweig.Location(lat,lon,25,10),
                                   output_dir=out, conifer=True)
        grid = result.utci_mean[ROWS,COLS].copy()
    if not np.isfinite(grid).all() or np.any((grid < -40)|(grid > 85)):
        raise RuntimeError('Unexpected SOLWEIG field')
    return tuple(float(v) for v in grid)

def impact(points, before, after):
    before,after = np.asarray(before),np.asarray(after)
    delta = after-before
    def segment(ids):
        mask = np.array(ids,dtype=bool)
        if not np.any(mask):
            raise RuntimeError('No exposure cells')
        b,a,d = before[mask],after[mask],delta[mask]
        local = np.flatnonzero(mask)
        newly = [int(np.count_nonzero((b<t)&(a>=t)))*CELL_AREA for t in (LIMIT,SEVERE)]
        rescued = [int(np.count_nonzero((b>=t)&(a<t)))*CELL_AREA for t in (LIMIT,SEVERE)]
        high = int(np.argmax(d))
        return {'area':len(d)*CELL_AREA,'entered32':newly[0],'entered38':newly[1],
                'left32':rescued[0],'left38':rescued[1],'warmer1':int(np.count_nonzero(d>=1))*CELL_AREA,
                'deltaMean':round(float(d.mean()),3),'peak':round(float(d[high]),3),
                'point':points[local[high]] if d[high] >= 0.1 else None}
    inner = [(-42<=x<=42 and -72<=z<=26) for x,z in points]
    return {'total':segment([True]*len(points)), 'square':segment(inner),
            'paths':segment([not s for s in inner])}

def experiment(case, percent, pattern):
    if not isinstance(case,str) or case not in CASES:
        raise ValueError('Invalid weather preset')
    affected = removal(percent,pattern)
    base = solve(case,())
    changed = changed_grid(case,percent,pattern)
    points = [[int(x),int(z)] for x,z in zip(XX[affected],ZZ[affected])]
    before,after = metrics(base),metrics(changed)
    return {'case':case,'forcing':CASES[case],'percent':percent,'pattern':pattern,
            'engine':'SOLWEIG '+solweig.__version__,'points':POINTS,
            'before':{**before,'grid':[round(x,2) for x in base]},
            'after':{**after,'grid':[round(x,2) for x in changed]},
            'change':[round(b-a,2) for a,b in zip(base,changed)],
            'impact':impact(POINTS,base,changed),
            'canopy':{'snapshot':2021,'before':int(np.count_nonzero(CDSM))*CELL_AREA,
                      'removed':len(points)*CELL_AREA,'cells':points}}
