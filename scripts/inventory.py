"""Build the browser inventory from the City of Melbourne CC BY export."""
import csv
import hashlib
import io
import json
import pathlib
import sys
import urllib.request

BASE = 'https://data.melbourne.vic.gov.au/api/explore/v2.1/catalog/datasets/trees-with-species-and-dimensions-urban-forest'
OUT = pathlib.Path(__file__).resolve().parents[1] / 'public/research/inventory.json'


def compact(raw, meta):
    if meta['license'] != 'CC BY':
        raise ValueError('Review changed licence before redistributing')
    rows = []
    ids = set()
    labels = {key: {} for key in ('scientific_name', 'common_name', 'genus', 'family',
                                  'precinct', 'located_in', 'age_description')}
    for r in csv.DictReader(io.StringIO(raw.decode('utf-8-sig')), delimiter=';'):
        tree = int(r['com_id'])
        lat, lon = float(r['latitude']), float(r['longitude'])
        dbh = int(r['diameter_breast_height']) if r['diameter_breast_height'] else None
        if tree in ids or not (-38.1 < lat < -37.5 and 144.6 < lon < 145.3):
            raise ValueError(f'Duplicate ID or invalid coordinates at {tree}')
        ids.add(tree)
        codes = [values.setdefault(r[key] or 'Unknown', len(values)) for key, values in labels.items()]
        rows.append([tree, round(lon, 6), round(lat, 6), dbh, *codes])
    if not rows or len(rows) != meta['records_count']:
        raise ValueError('Incomplete inventory')
    return dict(source=BASE, modified=meta['modified'], license=meta['license_url'],
                sha256=hashlib.sha256(raw).hexdigest(),
                fields=['id', 'lon', 'lat', 'dbh', *labels],
                labels={key: list(values) for key, values in labels.items()}, rows=rows)


if __name__ == '__main__':
    if len(sys.argv) == 3:
        raw = pathlib.Path(sys.argv[1]).read_bytes()
        catalog = json.loads(pathlib.Path(sys.argv[2]).read_bytes())
    else:
        catalog = json.load(urllib.request.urlopen(BASE, timeout=60))
        raw = urllib.request.urlopen(BASE + '/exports/csv', timeout=120).read()
    inventory = compact(raw, catalog['metas']['default'])
    OUT.write_text(json.dumps(inventory, separators=(',', ':')) + '\n')
