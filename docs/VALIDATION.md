# Validation: what VerdantIQ can and cannot prove

**This release has computational evidence. It does not have field measurements, approved planting locations, or a verified watering prescription.** The current 500 m² result is modeled incremental shade at one instant on the hardscape-screened candidate mask. It is not a temperature effect, a realized gain, or a guaranteed park-wide result.

## Reproduce the checks

From the repository root, with Node, npm, and Python 3.11 or later installed:

```sh
npm ci
python3 verification/verify.py
python3 -m venv .venv
. .venv/bin/activate
pip install -r verification/requirements.txt
python3 verification/verify.py --references --output validation-local.json
python3 verification/verify.py --live-source
```

The first command set uses the committed gzip and the browser's actual model with Python's standard library; it does not refresh the snapshot. The second uses pvlib/NREL SPA and SciPy/HiGHS as independent numerical comparators. The opt-in City query samples two live public layers; other network checks are not part of standard user execution. See [run evidence](../verification/evidence.json).

## Validation status

| Claim | Check | What it proves |
| --- | --- | --- |
| Melbourne data are transformed coherently | Checksummed snapshot; polygon enclosure, numeric vertices, positive height, extent and unique tree-ID checks | Internal integrity and reproducibility, not whether every mapped feature is still there |
| Local coordinates and building heights match city records | Query sampled tree IDs and building IDs independently through the City records API: 9/9 tree matches and 6/6 building matches | Transformation and provenance for the sampled records only |
| Solar angles are in the right frame | 40 timestamps across five dates in Carlton compared with geometric NREL SPA outputs, with wrapped azimuth distance. Largest deltas: 0.218° elevation and 0.291° azimuth | Solar geometry agreement over sampled cases, not actual shade under real clouds |
| Rasterisation of one building is correct | Analytic 45° example, 10 m prism, 1,890 grid centres off polygon/shadow boundaries | One controlled case on level ground, not general urban geometry or tree translucency |
| Selected plantings meet the modeled constraints | Recompute new coverage without overlap; independently audit all 81 options and recheck cost, water, spacing and mask | Optimizer obeys the declared constraints, not actual landscape feasibility |
| Archived run before the hardscape screen | Full binary optimization on the committed options returns 596 m² at 0% solver gap, versus 572 m² heuristic; 4,096 combinations also enumerated separately on a six-site subset | 596 m² is optimal only over those candidates, options, inputs, grid and objective |

**Current fair baseline:** at AUD 8,000 and 900 L/week, both placement methods yield 460 m² with the medium crown profile. The mixed-profile plan and exact solver both yield 500 m². The archived pre-screen run below used a different candidate mask.

**Archived baseline:** within the same Medium profile, farthest-first spacing yielded 456 m² and greedy placement yielded 544 m². The 572 m² mixed-profile result changes both positions and profiles. Do not attribute its entire difference to placement alone.

## How to verify it on the ground in Melbourne

### 1. Check position, eligibility and permissions

Export the plan's GeoJSON with its timestamp, age/size assumptions and snapshot hash. Have a site partner check the coordinates against current orthophotography and municipal land/road records. On site, survey all recommended planting points and a sample of rejected points. Record positioning uncertainty, pavement, tree pits and mature crown/root clearances; inspect canopy dimensions and building heights using a surveyed or calibrated method. An arborist/site manager must confirm soil depth and compaction, drainage, soil volume, tree health and species suitability, overhead lines, underground utilities, pedestrian/vehicle clearances and landowner approval. Do not plant, mark pavement permanently, or disturb soil without permission.

Track false-positive candidates and exclusion reasons. A point rejected by a real-world safety or access criterion is infeasible even if the software accepted it. Add that criterion to the constraints before recomputing.

### 2. Compare existing shade without planting anything

Mark at least 30 distributed ground-control sample points, including open sun, buildings, existing trees and boundary points. Record surveyed coordinates/elevation, sensor method and reference uncertainty. On three clear days across at least two seasons, observe each point at several predeclared hours (e.g. 10:00, 12:00, 14:30 and 16:00 **AEST**, fixed UTC+10 even during Melbourne daylight-saving time; log UTC to avoid ambiguity). Collect timestamped photos and/or direct irradiance readings against a simultaneous unshaded reference. For image masks, orthorectify imagery using measured landmarks. Store ambiguous penumbra, clouds and missing readings separately with a stated label rule; never count them as model agreement by default.

First check sun angle independently with a measured vertical gnomon on level ground (length = height / tan(elevation)). Then compare the frozen shade map with field classifications at the same time. Report a confusion matrix, shade IoU, area error in m² and boundary offsets in metres, with a confidence interval clustered by date or location. Compare both to the no-model baseline (e.g. all open sun). Calibrate tree height/opacity and ground elevations on only some dates; keep at least one date or location entirely held out. Agree acceptance thresholds with the site partner **before** viewing results; for a student pilot, propose IoU ≥0.70 as a starting target, not a claim or City standard.

### 3. Test the layout and irrigation claim

For near-term shape checks use surveyed mature trees with equivalent height and canopy as analogues; this can test shadow assumptions, **not** prove that newly planted trees will reach the same dimensions. For a real pilot, compare matched plots receiving a greedy layout and a predeclared equal-profile uniform layout, with the same feasible species, allowable sites, age and budgets. Randomize plot allocation where practicable or report the matched observational design and confounders. Measure ground shade by the same protocol, canopy and survival at installation and subsequent seasons, and actual weekly irrigation litres with calibrated meters plus root-zone soil moisture, rainfall and maintenance logs. Distinguish installation-year and mature-canopy scenarios. A temperature claim would require separately designed, shielded air temperature or surface temperature measurements with matched controls; shade statistics are not a substitute.

## References

- [NREL SPA technical report](https://www.osti.gov/biblio/15003974) and [pvlib implementation documentation](https://pvlib-python.readthedocs.io/en/stable/reference/generated/pvlib.solarposition.spa_python.html).
- [City of Melbourne's tree selection and site suitability guidelines](https://mvga-prod-files.s3.ap-southeast-4.amazonaws.com/public/2024-07/urban-forest-diversity-guidelines.pdf#page=15) and [City design and construction standards (tree irrigation)](https://mvga-prod-files.s3.ap-southeast-4.amazonaws.com/public/SiteCollectionDocuments/design-and-construction-standards.pdf#page=95). Confirm applicability with the project arborist and land manager.
