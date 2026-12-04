#!/usr/bin/env python3
"""Download and normalize a bounded snapshot of source records (no API key)."""
import argparse, hashlib
import datetime, gzip, json, math, pathlib, urllib.request, urllib.parse, concurrent.futures
LAT, LON = -37.803148, 144.965761
LAT_M, LON_M = 111000, 111320 * math.cos(math.radians(LAT))
HALF=280
HOST='https://data.melbourne.vic.gov.au'
DATASETS={
 'buildings':('2020-building-footprints','geo_shape'),
 'trees':('trees-with-species-and-dimensions-urban-forest','geolocation'),
 'canopy':('tree-canopies-2021-urban-forest','geo_shape'),
 'roads':('road-corridors','geo_shape'),
}
def local(lon,lat):
 return [round((lon-LON)*LON_M,2),round((LAT-lat)*LAT_M,2)]
def load(item):
 key,(slug,field)=item
 def get(path,params={}):
  uri=f'{HOST}/api/explore/v2.1/catalog/datasets/{slug}{path}?'+urllib.parse.urlencode(params)
  with urllib.request.urlopen(uri,timeout=45) as response: return json.load(response)
 catalog=get('')
 license=catalog['metas']['default'].get('license')
 if not license or 'cc by' not in license.lower(): raise ValueError((slug,license))
 a,b,c,d=LON-HALF/LON_M,LAT-HALF/LAT_M,LON+HALF/LON_M,LAT+HALF/LAT_M
 query=f'intersects({field}, geom\'POLYGON(({a} {b},{c} {b},{c} {d},{a} {d},{a} {b}))\')'
 # One bounded export avoids duplicates and omissions from unstable offset pages.
 expected=get('/records',{'where':query,'limit':1})['total_count']
 rows=get('/exports/json',{'where':query})
 if not isinstance(rows,list) or len(rows)!=expected or not rows:
  raise RuntimeError((slug,'export count did not match filtered record count',expected))
 if key=='trees' and len({r.get('com_id') for r in rows})!=len(rows):
  raise RuntimeError((slug,'duplicate tree IDs in export'))
 meta={'name':catalog['metas']['default'].get('title',slug),'url':f'{HOST}/explore/dataset/{slug}/','license':license,'sourceRows':len(rows)}
 out=[]
 for i,r in enumerate(rows):
  if key=='trees':
   g=r[field]
   out.append({'id':r['com_id'],'p':local(g['lon'],g['lat']),'name':r.get('common_name'),'species':r.get('scientific_name'),'dbh':r.get('diameter_breast_height')})
   continue
  g=r[field]; shape=g.get('geometry',g)
  polys=shape['coordinates'] if shape['type']=='MultiPolygon' else [shape['coordinates']] if shape['type']=='Polygon' else []
  for poly in polys:
   rings=[[local(*p[:2]) for p in ring] for ring in poly]
   if not rings or len(rings[0])<4:continue
   feature={'rings':rings}
   if key=='buildings':
    height=r.get('footprint_extrusion')
    if height is None or height<=0:continue
    feature.update(h=height,id=r.get('structure_id'),tier=r.get('tier'),base=r.get('footprint_min_elevation'))
   out.append(feature)
 if not out:raise RuntimeError((slug,'no usable records'))
 if key=='buildings':
  ref=sorted([x['base'] for x in out if x['tier']==1 and x['base'] is not None]); ref=ref[len(ref)//2]
  for f in out:f['y']=round(max(0,(f['base'] if f['base'] is not None else ref)-ref),2)
 print(key,len(rows),'→',len(out),license,flush=True)
 return key,out,meta
def main():
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('--check-only',action='store_true',help='Verify the full bounded exports without writing a new snapshot.')
 args=parser.parse_args()
 with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex: layers=list(ex.map(load,DATASETS.items()))
 if args.check_only:return
 snapshot=dict(origin=[LON,LAT],half=HALF,accessed=datetime.date.today().isoformat(),sources={k:m for k,_,m in layers},**{k:d for k,d,_ in layers})
 out=pathlib.Path(__file__).resolve().parents[1]/'data/carlton.json.gz'
 tmp=out.with_suffix('.tmp')
 payload=(json.dumps(snapshot,separators=(',',':'),ensure_ascii=False)+'\n').encode()
 tmp.write_bytes(gzip.compress(payload,compresslevel=9,mtime=0))
 tmp.replace(out)
 out.with_name('carlton.sha256').write_text(hashlib.sha256(payload).hexdigest()+'\n')
if __name__=='__main__':main()
