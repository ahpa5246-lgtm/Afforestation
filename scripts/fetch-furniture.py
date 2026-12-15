"""Export bounded, publicly licensed City of Melbourne furniture positions."""
from collections import Counter
from datetime import datetime, timezone
from math import cos, radians
from pathlib import Path
import json
from urllib.parse import urlencode
from urllib.request import urlopen

SLUG = 'street-furniture-including-bollards-bicycle-rails-bins-drinking-fountains-horse-'
HOST = 'https://data.melbourne.vic.gov.au'
API = f'{HOST}/api/explore/v2.1/catalog/datasets/{SLUG}'
LICENSE = 'https://creativecommons.org/licenses/by/4.0/legalcode'
LON, LAT = 144.965761, -37.803148
DX, DZ, HALF = 111320*cos(radians(LAT)), 111000, 282.5
KINDS = {'seat':'seat', 'litter bin':'bin', 'bollard':'bollard', 'bicycle rail':'rack',
         'bicycle rails':'rack', 'hoop':'rack', 'floral crate/planter box':'planter', 'picnic setting':'picnic',
         'drinking fountain':'fountain'}

def load(url):
    with urlopen(url, timeout=20) as stream:
        return json.load(stream)

def main():
    metadata = load(API)
    assert metadata['metas']['default']['license_url'] == LICENSE
    lon0, lon1, lat0, lat1 = LON-HALF/DX, LON+HALF/DX, LAT-HALF/DZ, LAT+HALF/DZ
    ring = f'{lon0} {lat0},{lon1} {lat0},{lon1} {lat1},{lon0} {lat1},{lon0} {lat0}'
    rows, total = [], None
    for offset in range(0,900,100):
        args = {'where':f"within(geo_point_2d, geom'POLYGON (({ring}))')",
                'limit':100,'offset':offset,'order_by':'assetid','select':'assetid,type,description,geo_point_2d'}
        page = load(API+'/records?'+urlencode(args))
        if total is None:
            total = page['total_count']
        assert total == page['total_count'] and total < 900
        rows.extend(page['results'])
        if len(rows) >= total:
            break
    assert len(rows) == total and len({r['assetid'] for r in rows}) == total
    features = []
    for r in rows:
        kind = KINDS.get(r['type'].lower().strip())
        if not kind:
            continue
        geo = r['geo_point_2d']
        x, z = (geo['lon']-LON)*DX, (LAT-geo['lat'])*DZ
        assert abs(x)<=HALF and abs(z)<=HALF
        features.append([r['assetid'],kind,round(x,4),round(z,4),'back to back' in (r.get('description') or '').lower()])
    payload = {'source':f'{HOST}/explore/dataset/{SLUG}/information/', 'license':'CC BY 4.0',
               'retrieved':datetime.now(timezone.utc).date().isoformat(),
               'origin':[LON,LAT], 'queried':total,'counts':dict(Counter(r[1] for r in features)), 'features':features}
    path = Path(__file__).resolve().parents[1]/'data/carlton-street-furniture.json'
    path.write_text(json.dumps(payload,separators=(',',':'))+'\n')
    print(f"{len(features)} supported records from {total}: {payload['counts']}")

if __name__ == '__main__':
    main()
