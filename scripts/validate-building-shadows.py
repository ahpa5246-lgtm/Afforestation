#!/usr/bin/env python3
"""Independent GEOS intersection oracle for the pinned Carlton study cells.

This is geometry verification under declared flat reference-plane assumptions,
NOT a validation against observed shadows or temperatures.
Requires Python 3.10+, numpy and shapely 2.1.2; Node deps must be installed.
"""
import gzip, hashlib, json, math, pathlib, subprocess, sys
import numpy as np
import shapely
from shapely.geometry import Polygon
ROOT=pathlib.Path(__file__).resolve().parents[1]
archive=(ROOT/'data/carlton.json.gz').read_bytes()
data=json.loads(gzip.decompress(archive))
scenarios=json.loads(subprocess.check_output(['node','scripts/export-shadow-validation.mjs'],cwd=ROOT))
polygons=[]
invalid=0
for building in data['buildings']:
    p=Polygon(building['rings'][0],building['rings'][1:])
    if not p.is_valid:
        invalid+=1
        p=shapely.make_valid(p)
    polygons.append((building,p))
results=[]
for case in scenarios:
    points=np.asarray(case['points'],dtype=float)
    old=np.asarray(case['previous'],dtype=bool)
    new=np.asarray(case['corrected'],dtype=bool)
    sun=case['sun']
    direction=np.array([sun['dx'],sun['dz']])/math.tan(sun['altitude'])
    truth=np.zeros(len(points),dtype=bool)
    # A ray from a ground point intersects this prism iff the horizontal
    # line between that ray's lower and upper elevations intersects its polygon.
    # GEOS is independent of the JS winding and segment intersection routines.
    for b,p in polygons:
        bottom=direction*b.get('y',0)
        top=bottom+direction*b['h']
        mn=np.minimum(bottom,top)+np.asarray(p.bounds[:2])
        mx=np.maximum(bottom,top)+np.asarray(p.bounds[2:])
        ids=np.flatnonzero((points>=mn).all(1)&(points<=mx).all(1)&~truth)
        if not len(ids):continue
        segments=shapely.linestrings(np.stack([points[ids]-bottom,points[ids]-top],axis=1))
        truth[ids]=shapely.intersects(p,segments)
    counts={'points':len(points),'previousFalseShade':int(np.sum(old&~truth)),'previousMissedShade':int(np.sum(~old&truth)),
            'correctedFalseShade':int(np.sum(new&~truth)),'correctedMissedShade':int(np.sum(~new&truth)),
            'oldShadeM2':int(old.sum())*4,'correctedShadeM2':int(new.sum())*4,'referenceShadeM2':int(truth.sum())*4}
    results.append({'window':case['window'],'offsetM':case['offsetM'],'date':case['date'],'timeAEST':case['hour'],**counts})
report={'datasetSha256':hashlib.sha256(archive).hexdigest(),'geometryReference':f'Shapely {shapely.__version__} / GEOS {shapely.geos_version_string}',
        'buildingRecords':len(polygons),'nonzeroModeledBase':sum(b.get('y',0)>0 for b,_ in polygons),'invalidPolygonsRepairedInReference':invalid,
        'scenarioCount':len(results),'scope':'Building-only shadow classification, 2 m grids in Argyle Square and four nearby windows in the pinned Carlton snapshot, fixed UTC+10. Geometry and shared solar inputs are used; no observed field calibration.',
        'totals':{k:sum(r[k] for r in results) for k in ('points','previousFalseShade','previousMissedShade','correctedFalseShade','correctedMissedShade')},'scenarios':results}
print(json.dumps(report,indent=2))

if report['totals']['correctedFalseShade'] or report['totals']['correctedMissedShade']:
    sys.exit('Corrected classifications disagree with the independent GEOS reference')
