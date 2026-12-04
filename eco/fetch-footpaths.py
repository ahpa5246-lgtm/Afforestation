"""Retrieve the bounded City of Melbourne CC BY 4.0 footpath layer."""
import gzip
import json
import math
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

root = Path(__file__).resolve().parents[1]
with gzip.open(root / 'data/carlton.json.gz', 'rt') as src:
    lon, lat = json.load(src)['origin']
url = "https://data.melbourne.vic.gov.au/api/explore/v2.1/catalog/datasets/footpaths"
polygon = "144.9644 -37.8046,144.9672 -37.8046,144.9672 -37.8021,144.9644 -37.8021,144.9644 -37.8046"
def get(suffix):
    with urlopen(url + suffix, timeout=30) as response:
        return json.load(response)
meta = get('')['metas']['default']
assert meta['license'] == 'CC BY' and 'by/4.0' in meta['license_url']
def local(p):
    x, y = p
    return [round((x-lon)*111320*math.cos(math.radians(lat)),3), round((lat-y)*111000,3)]
rows = []
total = 1
while len(rows) < total:
    r = get('/records?' + urlencode({'where': f"intersects(geo_shape, geom'POLYGON(({polygon}))')",
                                     'order_by': 'prop_id', 'select':'geo_shape,prop_id', 'limit':100, 'offset':len(rows)}))
    total = r['total_count']
    assert 0 < total <= 500 and r['results'], "Unexpected size"
    rows.extend(r['results'])
out = []
for row in rows:
    source = row['geo_shape']['geometry']
    polys = source['coordinates'] if source['type'] == 'MultiPolygon' else [source['coordinates']]
    for poly in polys:
        out.append([[local(p) for p in ring] for ring in poly])
(root/'eco/footpaths.json').write_text(json.dumps({'source':url,'license':meta['license_url'],
    'records':len(rows),'polygons':out},separators=(',',':'))+'\n')
