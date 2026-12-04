#!/usr/bin/env python3
"""Import Carlton's measured 2023 municipal building tiers for the visual view."""
import collections
import importlib.util
import json
import pathlib
import urllib.parse
import urllib.request

spec = importlib.util.spec_from_file_location("snapshot", pathlib.Path(__file__).with_name("fetch-data.py"))
geo = importlib.util.module_from_spec(spec)
spec.loader.exec_module(geo)
SLUG = '2023-building-footprints'
ROOT = f'{geo.HOST}/api/explore/v2.1/catalog/datasets/{SLUG}'

def get(suffix, **query):
    with urllib.request.urlopen(ROOT + suffix + '?' + urllib.parse.urlencode(query), timeout=40) as r:
        return json.load(r)

def main():
    meta = get('')['metas']['default']
    license = meta.get('license', '')
    if 'cc by' not in license.lower() or 'cc by-' in license.lower():
        raise RuntimeError(f'Review the source licence: {license}')
    a, b, c, d = geo.LON-geo.HALF/geo.LON_M, geo.LAT-geo.HALF/geo.LAT_M, geo.LON+geo.HALF/geo.LON_M, geo.LAT+geo.HALF/geo.LAT_M
    where = f"intersects(geo_shape, geom'POLYGON(({a} {b},{c} {b},{c} {d},{a} {d},{a} {b}))')"
    expected = get('/records', where=where, limit=1)['total_count']
    rows = get('/exports/json', where=where)
    if not rows or len(rows) != expected or len({r['objectid'] for r in rows}) != expected:
        raise RuntimeError('Incomplete or duplicate architecture records')
    bases = sorted({r['structure_id']:r['structure_min_elevation'] for r in rows if r.get('structure_min_elevation') is not None}.values())
    datum = bases[len(bases)//2]
    out = []
    classes = collections.Counter()
    for r in sorted(rows, key=lambda r:r['objectid']):
        base, top = r.get('footprint_min_elevation'), r.get('footprint_max_elevation')
        if not isinstance(base,(int,float)) or not isinstance(top,(int,float)) or top <= base:
            continue
        g = r['geo_shape']['geometry']
        if g['type'] not in ('Polygon','MultiPolygon'):
            raise RuntimeError(g['type'])
        roof = r.get('roof_type') or 'Unknown'
        for poly in g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]:
            rings = [[geo.local(*p[:2]) for p in ring] for ring in poly]
            if not rings or any(len(set(map(tuple, ring)))<3 for ring in rings):
                continue
            y = round(base-datum,2)
            out.append(dict(id=r['structure_id'], rings=rings, y=y, h=round(top-base,2), roof=roof))
            classes[roof]+=1
    manifest = dict(origin=[geo.LON,geo.LAT], source=f'{geo.HOST}/explore/dataset/{SLUG}/', license=license, sourceRows=expected, count=len(out), structures=len({b['id'] for b in out}), datumAhd=datum, roofClasses=classes)
    target = pathlib.Path(__file__).resolve().parents[1]/'public/data/carlton-architecture.json'
    target.write_text(json.dumps(dict(**manifest,buildings=out), separators=(',',':'))+'\n')
    print({**manifest,'bytes':target.stat().st_size})

if __name__ == '__main__':
    main()
