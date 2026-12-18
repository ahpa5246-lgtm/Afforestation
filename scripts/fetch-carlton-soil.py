"""Print a small CC BY soil context snapshot; never assigns current pit soil."""
import argparse
import gzip
import json
import math
from pathlib import Path
from urllib.request import urlopen
from urllib.parse import urlencode
from shapely.geometry import shape, box, Polygon, MultiPolygon
from shapely.ops import transform

BASE = "https://data.melbourne.vic.gov.au/api/explore/v2.1/catalog/datasets/"
ROOT = Path(__file__).resolve().parents[1]
NAMES = ("soil-types-by-area-urban-forest", "soil-sensor-locations", "soil-textures-at-various-depths")
SITE_URL = "https://data.melbourne.vic.gov.au/explore/dataset/"


def fetch(name, directory):
    core = {"limit": 100}
    depth = name == NAMES[2]
    if depth:
        core["where"] = "location like '%Argyle%' or location like '%Carlton%'"
    if directory:
        return json.loads((directory / ("vq-" + name + ("-pilot" if depth else "") + ".json")).read_text())
    with urlopen(BASE + name + "/records?" + urlencode(core), timeout=30) as reply:
        return json.load(reply)


def get_records(doc):
    if doc["total_count"] != len(doc["results"]):
        raise ValueError("Incomplete municipal export")
    return doc["results"]


def soil_snapshot(directory):
    with gzip.open(ROOT / "data/carlton.json.gz", "rt") as f:
        lon, lat = json.load(f)["origin"]
    def project(x,y,z=None):
        return ((x-lon)*111320*math.cos(math.radians(lat)),(lat-y)*111000)
    source = [fetch(name, directory) for name in NAMES]
    areas, sensors, samples = [], [], []
    for row in get_records(source[0]):
        if not row["geo_shape"] or not row["soil"]:
            continue
        geom=transform(project,shape(row["geo_shape"]["geometry"])).buffer(0).intersection(box(-175,-175,175,175))
        polys=[geom] if isinstance(geom, Polygon) else list(geom.geoms) if isinstance(geom, MultiPolygon) else []
        for poly in polys:
            if poly.is_empty or poly.area<1:
                continue
            rings = [[[round(x,3),round(z,3)] for x,z in ring.coords]
                     for ring in [poly.exterior, *poly.interiors]]
            areas.append(dict(soil=row["soil"],subBase=row["sub_base"],rings=rings))
    for row in get_records(source[1]):
        p=row["location"]
        if not p:
            continue
        point=[round(n,3) for n in project(p["lon"],p["lat"])]
        if max(map(abs,point))<=175:
            sensors.append(dict(id=row["site_id"],name=row["site_name"],p=point))
    for row in get_records(source[2]):
        geo=row["geo_point_2d"]
        if not geo:
            continue
        point=[round(n,3) for n in project(geo["lon"],geo["lat"])]
        if max(map(abs,point))<=175:
            samples.append(dict(name=row["location"],p=point,
                                textures=[v if v and v.strip().lower()!="no data" else None
                                          for v in (row["_0_400"],row["_400_700"],row["_700_1000"])]))
    return dict(origin=[lon,lat],radius=175,
                sources=[dict(url=SITE_URL+name+"/information/",rows=doc["total_count"],license="CC BY 4.0")
                         for name,doc in zip(NAMES,source)],
                areas=sorted(areas,key=lambda row:(row["soil"],str(row["rings"][0][0]))),
                sensors=sorted(sensors,key=lambda row:row["id"]),
                samples=sorted(samples,key=lambda row:(row["name"],str(row["p"]))))


if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--cache",type=Path)
    print(json.dumps(soil_snapshot(parser.parse_args().cache),separators=(",",":")))
