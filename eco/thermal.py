"""Controlled SOLWEIG comparisons; never an observation or forecast."""
import gzip
import json
import math
import tempfile
from datetime import datetime, timedelta
from functools import lru_cache
from pathlib import Path

import numpy as np
import solweig
from rasterio.features import rasterize
from rasterio.transform import from_origin
from shapely.geometry import Polygon

ROOT = Path(__file__).resolve().parents[1]
CASES = json.loads((ROOT / "eco/cases.json").read_text())
with gzip.open(ROOT / "data/carlton.json.gz", "rt") as raw:
    SITE = json.load(raw)
PROFILES = ((3, 5, 480, 70), (4.5, 7, 750, 110), (6, 9, 1100, 155))
CELL = 2
# The broader raster gives modeled neighbours around the central decision area.
X0, Z0, SIZE = -128, -152, 128
SHAPE = (SIZE, SIZE)
TRANSFORM = from_origin(X0 - 1, -Z0 + 1, CELL, CELL)
LIMIT = 32  # °C UTCI: start of strong heat stress
SEVERE = 38
MAX_SITES = 50

def shape(rings):
    return Polygon([(x, -z) for x, z in rings[0]],
                   [[(x, -z) for x, z in ring] for ring in rings[1:]]).buffer(0)

def burn(items, dtype):
    return rasterize(items, out_shape=SHAPE, transform=TRANSFORM, dtype=dtype)

def index(x, z):
    return ((z - Z0) // CELL, (x - X0) // CELL)

def district():
    buildings = [(shape(f["rings"]), f["h"] + f["y"]) for f in SITE["buildings"]]
    dsm = burn(sorted(buildings, key=lambda item: item[1]), "float32")
    ground = np.zeros(SHAPE, dtype="float32")
    canopies = [(shape(f["rings"]), 6) for f in SITE["canopy"]]
    cdsm = burn(canopies, "float32")
    cdsm[dsm > 0] = 0
    # Use default wall/ground radiation properties. Road polygons are an
    # exclusion mask, not a proxy for waterproofing or surface temperature.
    excluded = burn([(g, 1) for g, _ in buildings] +
                    [(shape(f["rings"]), 1) for f in SITE["roads"]], "uint8")
    paths = json.loads((ROOT / "eco/footpaths.json").read_text())
    walking = burn([(shape(rings), 1) for rings in paths["polygons"]], "uint8")
    points = [(x, z) for z in range(-110, 48, 2) for x in range(-76, 78, 2)
              if dsm[index(x, z)] == 0 and (
                  walking[index(x, z)] or
                  (-72 <= z <= 26 and -42 <= x <= 42 and not excluded[index(x, z)]))]

    return dsm, ground, cdsm, points

DSM, DEM, CDSM, POINTS = district()
ROWS, COLS = tuple(np.array(p) for p in zip(*(index(*point) for point in POINTS)))
XX, ZZ = np.meshgrid(X0 + np.arange(SIZE) * CELL, Z0 + np.arange(SIZE) * CELL)
ELIGIBLE = set(json.loads((ROOT / "eco/eligible.json").read_text()).get("keys", []))

def validate_plan(picks, budget, water):
    if not isinstance(picks, list) or len(picks) > MAX_SITES:
        raise ValueError("Invalid planting list")
    result, spend, demand = [], 0, 0
    for pick in picks:
        if not isinstance(pick, list) or len(pick) != 3 or any(type(x) is not int for x in pick):
            raise ValueError("A planting location must be [x,z,profile]")
        x, z, k = pick
        if not 0 <= k < len(PROFILES) or f"{x},{z}" not in ELIGIBLE:
            raise ValueError("Planting must use the verified candidate grid")
        r, _, cost, litres = PROFILES[k]
        if any(math.hypot(x - xx, z - zz) < max(8, .85 * (r + PROFILES[kk][0]))
               for xx, zz, kk in result):
            raise ValueError("Spacing violation")
        spend += cost
        demand += litres
        if spend > budget or demand > water:
            raise ValueError("Planting exceeds the budget or irrigation cap")
        result.append((x, z, k))
    return tuple(sorted(result)), spend, demand

@lru_cache(maxsize=4)
def prepared_surface(picks):
    crowns = CDSM.copy()
    for x, z, k in picks:
        radius, height, _, _ = PROFILES[k]
        active = ((XX-x)**2+(ZZ-z)**2 <= radius**2) & (DSM == 0)
        crowns[active] = np.maximum(crowns[active], height)
    return solweig.SurfaceData.prepare(dsm=DSM.copy(), dem=DEM.copy(), cdsm=crowns,
                                       pixel_size=CELL, smooth_quantized_dem=False)

@lru_cache(maxsize=48)
def solve(case, picks):
    spec = CASES[case]
    surface = prepared_surface(picks)
    hour = datetime.fromisoformat(spec["date"]) + timedelta(hours=spec["hour"], seconds=30)
    weather = solweig.Weather(hour, spec["air"], spec["rh"], spec["solar"], spec["wind"],
                              timestep_minutes=1)
    lon, lat = SITE["origin"]
    with tempfile.TemporaryDirectory(prefix="verdantiq-solweig-") as out:
        summary = solweig.calculate(surface, weather, solweig.Location(lat, lon, 25, 10),
                                    output_dir=out, conifer=True)
        grid = summary.utci_mean[ROWS, COLS].copy()
    if not np.isfinite(grid).all() or np.any((grid < -40) | (grid > 85)):
        raise RuntimeError("SOLWEIG returned values outside the pilot acceptance range")
    return tuple(float(v) for v in grid)

def metrics(result):
    return {"mean": round(sum(result) / len(result), 2),
            "p90": round(float(np.percentile(result, 90)), 2),
            "above": sum(x >= LIMIT for x in result) * CELL**2,
            "severe": sum(x >= SEVERE for x in result) * CELL**2}

def thermal_field(grid):
    # Classify and export the same unrounded samples. Format only in the UI.
    return {**metrics(grid), "grid": grid}

def answer(case, budget, water, proposals):
    if case not in CASES or type(budget) is not int or type(water) is not int or not 0 <= budget <= 30000 or not 0 <= water <= 3500:
        raise ValueError("Invalid pilot case or resource cap")
    if not isinstance(proposals, dict) or not proposals.keys() <= {"uniform", "shade", "heat"}:
        raise ValueError("Invalid candidate plans")
    specs = {name: validate_plan(picks, budget, water) for name, picks in proposals.items()}
    specs["existing"] = ((), 0, 0)
    results = {}
    for name, (picks, spend, demand) in specs.items():
        grid = solve(case, picks)
        results[name] = {"picks": picks, "cost": spend, "water": demand, **thermal_field(grid)}
    best = min(results, key=lambda n: (results[n]["above"], results[n]["severe"], results[n]["mean"], results[n]["cost"], n != "existing"))
    return {"engine": "SOLWEIG " + solweig.__version__, "case": case, "budget": budget, "water": water,
            "threshold": LIMIT, "points": POINTS, "result": results, "best": best}
