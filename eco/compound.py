"""Custom weather forcing for a paired, controlled Carlton heat experiment.

Meteorology is uniform across the sampled district. Nothing in this module
estimates drought extent, soil moisture, flood dynamics, ignition or wildfire.
"""
from datetime import datetime, timedelta
from functools import lru_cache
from math import exp, isfinite
from tempfile import TemporaryDirectory

import numpy as np
import solweig

from thermal import CASES, COLS, POINTS, ROWS, SITE, prepared_surface, thermal_field, validate_plan

LIMITS = {"air": (20, 45), "rh": (5, 95), "wind": (0.5, 15), "irrigationLoss": (0, 100)}
LABELS = {"compact", "medium", "mixed"}
FIXED = CASES["hot"]


def vpd(air, rh):
    """Instantaneous vapour pressure deficit (FAO-56 Equation 11, in kPa)."""
    return 0.6108 * exp(17.27 * air / (air + 237.3)) * (1 - rh / 100)


@lru_cache(maxsize=16)
def solve_custom(air, rh, wind, picks):
    surface = prepared_surface(picks)
    hour = datetime.fromisoformat(FIXED["date"]) + timedelta(hours=FIXED["hour"], seconds=30)
    weather = solweig.Weather(hour, air, rh, FIXED["solar"], wind, timestep_minutes=1)
    lon, lat = SITE["origin"]
    with TemporaryDirectory(prefix="verdantiq-compound-") as out:
        result = solweig.calculate(surface, weather, solweig.Location(lat, lon, 25, 10),
                                   output_dir=out, conifer=True)
        grid = result.utci_mean[ROWS, COLS].copy()
    if not np.isfinite(grid).all() or np.any((grid < -40) | (grid > 85)):
        raise RuntimeError("Custom forcing outside the pilot acceptance range")
    return tuple(float(v) for v in grid)


def experiment(settings, budget, water, proposals):
    if not isinstance(settings, dict) or set(settings) != LIMITS.keys():
        raise ValueError("Set temperature, humidity, wind and irrigation reduction")
    for key, (lo, hi) in LIMITS.items():
        value = settings[key]
        if type(value) not in (int, float) or not lo <= value <= hi or not isfinite(value):
            raise ValueError(f"{key} is outside the scenario range")
        if key in ("rh", "air", "irrigationLoss") and int(value) != value:
            raise ValueError(f"{key} must be a whole number")
        if key == "wind" and int(value * 2) != value * 2:
            raise ValueError("Use 0.5 m/s wind steps")
    if type(budget) is not int or type(water) is not int or not 0 <= budget <= 30000 or not 0 <= water <= 3500:
        raise ValueError("Invalid planting budget or base irrigation")
    available = water * (100 - int(settings["irrigationLoss"])) // 100
    if not isinstance(proposals, dict) or not proposals.keys() <= LABELS:
        raise ValueError("Unsupported scenario layout")
    plans = {name: validate_plan(picks, budget, available) for name, picks in proposals.items()}
    for name, k in (("compact", 0), ("medium", 1)):
        if name in plans and any(p[2] != k for p in plans[name][0]):
            raise ValueError("Profile does not match the scenario layout")
    results = {}
    seen = set()
    for name, (picks, cost, used) in {"existing": ((), 0, 0), **plans}.items():
        if picks in seen:
            continue
        seen.add(picks)
        grid = solve_custom(settings["air"], settings["rh"], settings["wind"], picks)
        results[name] = {"picks": picks, "cost": cost, "water": used, **thermal_field(grid)}
    baseline = results["existing"]
    fields = ("severe", "above", "mean")
    # Do not label a layout preferred if any tested heat outcome worsens.
    improves = [n for n, r in results.items() if n != "existing"
                and all(r[k] <= baseline[k] for k in fields)
                and any(r[k] < baseline[k] for k in fields)]
    best = min(improves, key=lambda n:tuple(results[n][k] for k in fields)
               + (results[n]["water"], results[n]["cost"])) if improves else "existing"
    return {"settings": settings, "budget": budget, "waterAvailable": available,
            "vpd": vpd(settings["air"], settings["rh"]), "fixed": FIXED, "engine": f"SOLWEIG {solweig.__version__}",
            "best": best, "points": POINTS, "result": results}
