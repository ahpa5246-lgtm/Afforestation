"""Capture the City of Melbourne road-surface inventory, clipped to the rendered Carlton platform."""
import urllib.request, urllib.parse, json, math, gzip, argparse
from datetime import date
from shapely import make_valid
from shapely.geometry import Polygon, MultiPolygon, Point, shape, box
from shapely.ops import transform, unary_union
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from collections import Counter
ROOT=Path(__file__).resolve().parents[1]
BASE='https://data.melbourne.vic.gov.au/api/explore/v2.1/catalog/datasets/road-segments-with-surface-type'
ORIGIN=(144.965761,-37.803148)
HALF=282.5
LAT_M=111000
DX=111320*math.cos(math.radians(ORIGIN[1]))
def get(endpoint,params=None):
 url=BASE+endpoint+('?' + urllib.parse.urlencode(params) if params else '')
 for retry in range(3):
  try:
   with urllib.request.urlopen(url,timeout=25) as r:return json.load(r)
  except OSError:
   if retry==2:raise
def collect():
 lon,lat=ORIGIN
 w,e=lon-HALF/DX,lon+HALF/DX
 s,n=lat-HALF/LAT_M,lat+HALF/LAT_M
 region=f"geom'POLYGON(({w} {s}, {e} {s}, {e} {n}, {w} {n}, {w} {s}))'"
 params={'where':f'intersects(json_geometry,{region})','select':'assetid,type,surfacematerial,json_geometry',
         'order_by':'assetid','limit':100}
 first=get('/records',params); rows=first['results']
 def batch(i): return get('/records',{**params,'offset':i})['results']
 with ThreadPoolExecutor(max_workers=4) as pool:
  for items in pool.map(batch,range(100,first['total_count'],100)):rows.extend(items)
 ids=[r['assetid'] for r in rows]
 assert len(set(ids))==len(rows)==first['total_count']
 return rows
def local(x,z,*_):
 return (x-ORIGIN[0])*DX,(ORIGIN[1]-z)*LAT_M

def polygons(g):
 if g.is_empty:return
 if g.geom_type=='Polygon':
  yield g
 elif hasattr(g,'geoms'):
  for part in g.geoms:yield from polygons(part)

def kind(r):
 t=r['type']
 if t=='Road Median': return {'Granitic Gravel':'medianGravel','Turf':'medianGrass'}.get(r['surfacematerial'],'medianPaved')
 return {'Road Carriageway':'carriageway','Road Footway':'footway','Road Kerb':'kerb','Road Channel':'gutter','Road Tram Formation':'tram','Road Nature Strip':'nature'}.get(t)

def pack(g):
 def ring(r):return [[round(x,2),round(z,2)] for x,z in r.coords]
 return [[ring(p.exterior),*(ring(h) for h in p.interiors)] for p in polygons(g) if p.area>.025]

def snapshot(rows):
 bounds=box(-HALF,-HALF,HALF,HALF)
 shapes={}
 for row in rows:
  k=kind(row)
  if k is None or not row.get('json_geometry'):
   raise ValueError(f"Unknown road record {row['assetid']} – {row['type']}")
  geo=row['json_geometry']
  if geo.get('type')=='Feature':geo=geo['geometry']
  g=transform(local,make_valid(shape(geo))).intersection(bounds)
  if not g.is_empty:shapes.setdefault(k,[]).append(g)
 groups={k:unary_union(v).simplify(.048,preserve_topology=True) for k,v in shapes.items()}
 source=ROOT/'data/carlton.json.gz'
 analytic=json.load(gzip.open(source,'rt'))
 assert analytic['origin']==list(ORIGIN)
 # The broad road reserve remains a fallback outside the classified snapshot.
 roads=[make_valid(Polygon(p['rings'][0],p['rings'][1:])) for p in analytic['roads']]
 outside=unary_union(roads).difference(bounds).simplify(.05,preserve_topology=True)
 median=unary_union([groups[k] for k in ('medianGravel','medianPaved','medianGrass')])
 lane_interior=unary_union([groups['carriageway'],groups['tram']]).buffer(-.27)
 conflict=[]; median_trees=[]
 for tree in analytic['trees']:
  point=Point(tree['p'])
  if median.covers(point):
   median_trees.append(tree['id'])
  elif lane_interior.covers(point) and not groups['footway'].covers(point):
   conflict.append(tree['id'])
 totals=Counter(kind(row) for row in rows)
 return {'source':'https://data.melbourne.vic.gov.au/explore/dataset/road-segments-with-surface-type/information/',
         'license':'https://creativecommons.org/licenses/by/4.0/','snapshot':date.today().isoformat(),
         'origin':ORIGIN,'half':HALF,'records':len(rows),'counts':totals,
         'surfaces':{key:pack(geo) for key,geo in groups.items()},'outerCorridors':pack(outside),
         'carriagewayConflicts':conflict,'medianTrees':median_trees}

if __name__=='__main__':
 args=argparse.ArgumentParser(description=__doc__)
 args.add_argument('--cached-records',type=Path)
 parsed=args.parse_args()
 rows=json.loads(parsed.cached_records.read_text()) if parsed.cached_records else collect()
 doc=snapshot(rows)
 dest=ROOT/'data/carlton-road-surfaces.json'
 dest.write_text(json.dumps(doc,separators=(',',':'))+'\n')
 print(dest.name, dest.stat().st_size, doc['records'], doc['counts'],
       {k:len(v) for k,v in doc['surfaces'].items()},
       len(doc['carriagewayConflicts']),len(doc['medianTrees']))
