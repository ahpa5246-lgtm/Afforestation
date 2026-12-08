"""Build a project-local hardscape exclusion grid; not municipal site approval."""
import json
from pathlib import Path

from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
roads = json.loads((ROOT / "data/carlton-road-surfaces.json").read_text())
paths = json.loads((ROOT / "eco/footpaths.json").read_text())
rings = paths["polygons"] + [p for layer in roads["surfaces"].values() for p in layer]
mask = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in rings])
margin = 1
# Same 8 m candidate lattice and study extent as src/model.js.
blocked = [f"{x},{z}" for z in range(-72, 27, 8) for x in range(-42, 43, 8)
           if mask.distance(Point(x, z)) <= margin]
record = {"origin": roads["origin"], "marginM": margin,
          "sources": [paths["source"], roads["source"]], "blocked": blocked}
(ROOT / "data/carlton-planting-mask.json").write_text(json.dumps(record, separators=(",", ":")) + "\n")
