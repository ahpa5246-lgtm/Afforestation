# Separate the model rank from a planting decision — 01 January 2027

This review follows the [weather sensitivity and tree-search report](https://github.com/ahpa5246-lgtm/Afforestation/blob/c718a2dcd56d07d9bd5d6775018dc4bb74c9fa4b/docs/WEATHER_AND_TREE_SEARCH.md). It leaves the public contest release, contest submissions, frozen GitHub/default branches and deployments unchanged.

## Problem and practical change

The previous thermal UI marked the best dimensionless model score “recommended”. Yet the exploratory low-radiation historical-window scenarios in the prior report had **zero** modelled square metres at ≥32 or ≥38°C UTCI at baseline and the leading tree decreased full-mask mean UTCI by only about 0.014°C. A positive model score, even from exhaustive search, is not enough evidence to recommend spending on physical planting.

The calculator, candidate screen, requested planning goal, costs, irrigation caps, source geometry, and model ranking rule are unchanged. New evidence describes the result independently of the ranking objective:

- `baseline-no-threshold-exposure`: no sampled area at either threshold in either baseline preset; a mean difference alone cannot establish a planting benefit.
- `mean-only`: some baseline threshold exposure, but no threshold-area reduction in either preset; modelled mean relief must not be confused with a measured benefit.
- `threshold-relief`: at least one area above a threshold decreased, with no aggregate worsening under the two controlled presets.
- `worsened`: at least one aggregate metric (mean, strong or very-strong area) worsened in a tested preset. This also covers an area crossing above a threshold from zero.
- `no-modeled-relief`: neither threshold area nor mean relief was detected.

Each result exposes `heatEvidence.cases` with baseline, plan, signed difference and a per-threshold status (baseline zero, unchanged, reduced, increased), plus the full-precision mean change. `selectionBasis` explicitly says model ranking only, not field benefit or approval. `affordableSingleTreeOptions` distinguishes no affordable profile/site option from a feasible layout which fails the decision rule. The two weather scenarios are still hypothetical original presets, not imported sensor records.

The planner shows this in the highest-model-rank card, selected-weather result and assumed cost/water labels. The printable decision brief uses the same bounded labels. GeoJSON records baseline alongside selected plan, threshold classification, full-precision mean difference, requested goal and solver objective, cost/irrigation caps and assumptions, and `planting_approval:false`. It does not add trees where none fit. Small nonzero mean changes are formatted as small values, not rounded into a misleading zero. There is no invented minimum effect threshold; field significance and actual cost-effectiveness remain unestablished.

## Verification

- The unchanged original source model and exact search still select Medium at (-34,-64) under AUD750/110 L/week, all 22 feasible single-tree options evaluated. Hot preset ≥38°C area: 4,332 → 4,220 m²; **all 12,144 m² remain ≥32°C**. This is modelled threshold-area change, not measured cooling.
- AUD2/110 L/week produces zero planting and no estimated benefit; feasible-but-no-positive-result is described distinctly.
- The previous archive-input validation is intentionally pinned to the earlier calculation commit. Reproduce it by checking out `c718a2dcd56d07d9bd5d6775018dc4bb74c9fa4b`, not this later branch with the modified decision-result metadata. That older script verifies source blob hashes deliberately.
- Full relevant tests: 92 Node tests, 46 Python tests; production build. Standalone loopback HTTP integration probes the actual local server (`GET /`, `GET /api/capabilities`, `POST /api/strategy`) at both resource cases.
- The focused browser regression was added for the real endpoint/export and a clearly labelled synthetic low-exposure response fixture. It could not launch in the current cloud environment because the Chromium symlink target is missing and the official headless Chromium download returned 400/ECONNRESET. No actual browser visual or download interaction is claimed. The export and report helper functions are checked with the real HTTP response and synthetic boundary cases.

## Reproduce

```sh
npm ci
npm test
npm run build
python3 -m venv .venv-eco
source .venv-eco/bin/activate
pip install -r eco/validation-requirements.txt
pip install -r eco/requirements-hosted.txt
python -m unittest discover -s eco -p 'test_*.py'
PYTHONPATH=eco python research/check-threshold-http.py
python eco/serve.py --port 4181
# In another terminal with a working Chromium runtime:
ECO_URL=http://127.0.0.1:4181 npm run test:e2e -- e2e/threshold-evidence.spec.js
```

The full thermal workflow remains a local/review Python service. No deployment was made. Field approval, nursery prices, irrigation/survival, measured thermal effect and calibration remain outside this evidence.
