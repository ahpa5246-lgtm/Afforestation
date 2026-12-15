"""Rebuild street centre lines and verified above-ground grate records for the Carlton preview."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen
import json
from math import cos, radians
from shapely import box, make_valid
from shapely.geometry import shape
from shapely.ops import transform
ROOT=Path(__file__).resolve().parents[1]
HOST='https://data.melbourne.vic.gov.au'
API=f'{HOST}/api/explore/v2.1/catalog/datasets'
LON,LAT=144.965761,-37.803148
DX,DZ,HALF=111320*cos(radians(LAT)),111000,282.5
LICENSE='https://creativecommons.org/licenses/by/4.0/legalcode'
NAMES={'lygon street','cardigan street','swanston street','pelham street','grattan street','queensberry street','drummond street','argyle place north','argyle place south','argyle place east','little cardigan street','carlton place'}
GRATES={'Grated OFK','Grated Kerbside','Grated Side Entry','Grated Manhole','Trench Grate','Lane Type'}
def load(url):
    for attempt in range(3):
        try:
            with urlopen(url,timeout=25) as f:return json.load(f)
        except OSError:
            if attempt==2:raise
def source(slug,geom,key,fields):
    w,e,s,n=LON-HALF/DX,LON+HALF/DX,LAT-HALF/DZ,LAT+HALF/DZ
    area=f"geom'POLYGON(({w} {s}, {e} {s}, {e} {n}, {w} {n}, {w} {s}))'"
    q=urlencode({'where':f'intersects({geom},{area})','order_by':key,'select':fields})
    endpoint=f'{API}/{slug}'
    assert load(endpoint)['metas']['default']['license_url']==LICENSE
    rows=load(f'{endpoint}/exports/json?{q}')
    count=load(f'{endpoint}/records?{q}&limit=1')['total_count']
    assert len(rows)==count
    return rows
def xy(lon,lat,*_):return (lon-LON)*DX,(LAT-lat)*DZ
def lines(geometry):
    if geometry.geom_type=='LineString' and geometry.length>=6:
        yield [[round(x,3),round(z,3)] for x,z in geometry.coords]
    elif hasattr(geometry,'geoms'):
        for part in geometry.geoms:yield from lines(part)
def pack(streets,drains):
    groups={}
    for r in streets:
        name=' '.join((r['maplabel'] or '').split())
        if name.lower() not in NAMES or not r['geo_shape']:continue
        geom=r['geo_shape']
        if geom['type']=='Feature':geom=geom['geometry']
        clip=transform(xy,make_valid(shape(geom))).intersection(box(-HALF,-HALF,HALF,HALF))
        groups.setdefault(name,[]).extend(lines(clip))
    ids=set()
    grates=[]
    for r in drains:
        k=r['object_type_lupvalue']; w=r['grate_width'] or 0; l=r['grate_length'] or 0
        if k not in GRATES or not (150<=w<=1800 and 150<=l<=4500):continue
        x,z=xy(r['location']['lon'],r['location']['lat'])
        if abs(x)>HALF or abs(z)>HALF:continue
        i=r['asset_number'];assert i not in ids;ids.add(i)
        grates.append([i,round(x,3),round(z,3),l/1000,w/1000,k])
    return {'origin':[LON,LAT],'half':HALF,'retrieved':datetime.now(timezone.utc).date().isoformat(),
      'sources':{k:f'{HOST}/explore/dataset/{k}/information/' for k in ['street-names','stormwater-pits']},
      'license':'CC BY 4.0','queried':{'streets':len(streets),'drains':len(drains)},
      'streets':[[n,line] for n,line in sorted(groups.items()) if line],'grates':grates}
if __name__=='__main__':
    with ThreadPoolExecutor(max_workers=2) as ex:
        streets=ex.submit(source,'street-names','geo_shape','mccid_gis','mccid_gis,geo_shape,maplabel')
        drains=ex.submit(source,'stormwater-pits','location','asset_number','asset_number,object_type_lupvalue,location,grate_width,grate_length')
        doc=pack(streets.result(),drains.result())
    (ROOT/'data/carlton-ground-details.json').write_text(json.dumps(doc,separators=(',',':'))+'\n')
    print(len(doc['streets']),len(doc['grates']))
