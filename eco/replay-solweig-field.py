#!/usr/bin/env python3
"""Replay the pinned upstream SOLWEIG field fixture, not Carlton observations.
Usage: python eco/replay-solweig-field.py /path/to/solweig-source
The upstream dataset is not copied to this repository.
"""
import csv, datetime, json, pathlib, subprocess, sys, tempfile, logging
logging.disable(logging.CRITICAL)
import numpy as np
import rasterio
import solweig
from solweig.loaders import load_params
from solweig.models.config import HumanParams
TAG_COMMIT='6032f1c74088bb7fb56dfa52aee3200dabcbe2df'
source=pathlib.Path(sys.argv[1]).resolve()
commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=source,text=True).strip()
if commit!=TAG_COMMIT or solweig.__version__!='0.1.0b104':
    raise SystemExit('Use pinned SOLWEIG v0.1.0b104 commit and wheel')
root=source/'tests/validation/gustav_adolfs'
x,y=json.loads((root/'poi.geojson').read_text())['geometry']['coordinates']
with rasterio.open(root/'DSM_GA.tif') as ras:
    row,col=ras.index(x,y)
readings=list(csv.DictReader((root/'measurements_ga.csv').open()))
materials=load_params(str(root/'parametersforsolweig_GA.json'))
human=HumanParams(abs_k=getattr(materials.Tmrt_params,'absK',0.70),abs_l=getattr(materials.Tmrt_params,'absL',0.95))
report=[]
with tempfile.TemporaryDirectory(prefix='verdantiq-solweig-field-') as tmp:
    tmp=pathlib.Path(tmp)
    surface=solweig.SurfaceData.prepare(dsm=str(root/'DSM_GA.tif'),dem=str(root/'DEM_GA.tif'),cdsm=str(root/'CDSM_GA.tif'),land_cover=str(root/'LC_GA.tif'),working_dir=str(tmp/'surface'))
    for day in ['20051011','20060726','20060801']:
        # The source's pinned met_clock.py documents the hour-ending alignment:
        # prepared forcing labels are 1h early relative to measured radiation.
        weather=solweig.Weather.from_umep_met(root/f'MetFile_{day}.txt',resample_hourly=False)
        for w in weather:w.datetime+=datetime.timedelta(hours=1)
        out=tmp/day
        solweig.calculate(surface=surface,weather=weather,location=solweig.Location(latitude=57.7,longitude=12.0,utc_offset=1,altitude=10.0),output_dir=out,outputs=['tmrt'],use_anisotropic_sky=True,materials=materials,human=human)
        paths=sorted((out/'tmrt').glob('*.tif'))
        if len(paths)!=len(weather):raise RuntimeError('Missing model outputs')
        predicted={}
        for w,p in zip(weather,paths,strict=True):
            with rasterio.open(p) as ras:predicted[w.datetime.hour]=float(ras.read(1)[row,col])
        pairs=[(float(m['Tmrt']),predicted[int(float(m['hour']))]) for m in readings if m['day']==day and m['Tmrt'] and int(float(m['hour'])) in predicted]
        a=np.asarray(pairs)
        if not len(a) or not np.isfinite(a).all():raise RuntimeError('No finite matched measurements')
        err=a[:,1]-a[:,0]
        report.append(dict(day=day,matched=len(pairs),rmseC=float(np.sqrt(np.mean(err**2))),maeC=float(np.mean(np.abs(err))),meanBiasC=float(err.mean()),r2=float(np.corrcoef(a.T)[0,1]**2)))
print(json.dumps(dict(engine=solweig.__version__,sourceCommit=commit,site='Gustav Adolfs torg, Gothenburg, Sweden',observationReference='Lindberg et al. (2008), https://doi.org/10.1007/s00484-008-0162-7',scope='Upstream field Tmrt fixture replay with documented clock alignment; not observed Carlton performance.',scores=report),indent=2))
