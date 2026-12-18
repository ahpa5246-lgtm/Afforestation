"""Optional SALib Morris screen for the greedy geometric model, not a forecast."""
from pathlib import Path
import json
import subprocess
import numpy as np
from SALib.sample import morris
from SALib.analyze import morris as analyze

PROBLEM = {
    "num_vars": 3,
    "names": ["crown_radius_factor", "cost_factor", "water_factor"],
    "bounds": [[0.8, 1.0], [1.0, 1.2], [1.0, 1.2]],
}
x = morris.sample(PROBLEM, N=32, num_levels=4, seed=2026)
p = subprocess.run(["node", str(Path(__file__).with_suffix(".mjs"))],
                   input=json.dumps(x.tolist()), text=True, capture_output=True, check=True)
y = np.array(json.loads(p.stdout), dtype=float)
r = analyze.analyze(PROBLEM, x, y, num_levels=4, seed=2026)
print(json.dumps({"runs": len(y), "bounds_are_assumptions": True,
                  "greedy_shade_m2_range": [float(y.min()), float(y.max())],
                  "mean_absolute_elementary_effect_m2": dict(zip(r["names"], r["mu_star"].tolist()))},
                 indent=2))
