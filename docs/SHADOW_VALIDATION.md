# Independent Carlton shadow audit — 30 December 2026

**Scope:** post-submission review of the reproducible baseline on this branch, not a change to the contest entry or public film Site. The model is tested against independent geometry, not observed shadows or measured cooling.

## What was wrong

The old extrusion algorithm projected a building footprint from ground level to `y+h`, including modeled empty space below a raised tier. A 10 m-high footprint placed between modeled heights 20 and 30 m at a 45° solar elevation projects from its 20 m lower offset, not from the origin. The new regression failed before the fix and passed afterward. The corrected building sweep translates by the lower offset and traverses only the occupied height interval. Ground exclusion remains conservative. The model still assumes a flat common reference plane; `y` is an approximation from AHD elevation records, not a survey of structure clearance or terrain.

## Blind-style independent cross-check

The audit uses all 921 municipal building polygons in the pinned 2020 footprints snapshot, including 571 elements with positive modeled base offsets. Other source layers and the 2 m sampling grid remain fixed; canopy is intentionally excluded to isolate the building shadow term. The five test windows are the central Argyle Square plot and four adjacent plots translated by 100 m north/south/east/west. There are 16 central seasonal/time cases and 8 in each adjacent window, for 48 total cases. Dates and times differ from those in the previously published static benchmark. This is not a statistical sample of all Melbourne or an observed field trial.

For each open ground cell, an independently implemented GEOS oracle asks whether a sunward segment with the declared extrusion's lower and upper elevations intersects that particular polygon. It does not use the JavaScript winding or edge intersection implementation. The shared solar vector comes from the existing SunCalc function; earlier solar tests are separate. All 921 input polygons were valid in GEOS; no reference geometry repairs were required. We count cells after exclusions. Each sampled cell represents 4 m² of modeled area.

| Evaluation | Previous algorithm | Corrected algorithm |
| --- | ---: | ---: |
| Total evaluated cell classifications | 42,344 | 42,344 |
| Falsely shaded cells vs GEOS | 60 | 0 |
| Missed shaded cells vs GEOS | 0 | 0 |
| Scenarios with mismatches | 7 / 48 | 0 / 48 |
| Eastern window, 08 July 2026, 09:00 fixed AEST | 932 m² | 784 m² |
| GEOS reference for that case | 784 m² | 784 m² |

Central Argyle Square cases already agreed before this correction; **there is no increase in claimed planting benefit**. The largest tested discrepancy was 148 m² of excess baseline building shade in the eastern window. Correcting that discrepancy is about model fidelity, not evidence of trees actually providing a 148 m² benefit.

Full [machine-readable results](shadow-validation-results.json) include the archived data SHA-256, versions, case-by-case results and aggregate counts. The script fails with nonzero exit if the corrected geometry disagrees with the oracle.

```bash
npm ci
npm test
npm run build
python3 -m venv .venv-shadow
. .venv-shadow/bin/activate
pip install numpy==2.3.5 shapely==2.1.2
python scripts/validate-building-shadows.py > reproduced.json
python -c 'import json; assert json.load(open("reproduced.json")) == json.load(open("docs/shadow-validation-results.json"))'
```

The installed Shapely wheel reports GEOS 3.13.1. Different platforms may report different library versions even if counts agree; preserve the version field. Local JS tests passed 7/7 and the production build completed. The local Playwright run could not launch the unavailable Chromium binary; the existing GitHub CI workflow has the browser test and installs Chromium dependencies. The signed-out competition URL was independently checked on 30 December and returned HTTP 200.

## Published-site compatibility / next step

The public static [revision 18](https://verdantiq-carlton-film.amazingatlas8.chatgpt.site/) predates this fix and its [published JavaScript entrypoint](https://verdantiq-carlton-film.amazingatlas8.chatgpt.site/assets/index-garden-v18.js) still contains the old sweep (`Go`, `Ft(o.h+(o.y||0),t)`). The main baseline and public Site are not identical builds. Preserve the earlier competition submission snapshot. To produce a future release, apply the same offset to the original source of that static build, or carefully port the correction to the exact saved build with a separate version, and rerun its [public evidence harness](https://verdantiq-carlton-film.amazingatlas8.chatgpt.site/evidence/benchmark.mjs) and UI tests. Do not substitute these branch benchmark numbers for published evidence before verifying the new release.

## Observations and physical validation — what is needed next

- Argyle Square [microclimate sensor metadata](https://discover.data.vic.gov.au/dataset/micro-climate) and [dataset](https://data.melbourne.vic.gov.au/explore/dataset/meshed-sensor-type-2/information/) report temperature and humidity. API checked 30 December: 105,097 records; `license` and `license_url` null; the first two retrieved records did not identify a coordinate or sensor name. Raw data have not been redistributed. Confirm metadata, sensor locations, units and rights before a public observation replay. These are air temperature/RH, not shade or radiant-temperature observations. The [sensor locations](https://data.melbourne.vic.gov.au/explore/assets/microclimate-sensor-locations/) and [station data](https://data.melbourne.vic.gov.au/explore/assets/meshed-sensor-type-1/) are leads, not verified matched measurements.
- The Melbourne municipal [2018 DSM](https://data.melbourne.vic.gov.au/explore/dataset/digital-surface-model/information/) is CC BY 4.0, 0.1 m capture resolution, and documented as a 12 GB archive. Acquire only necessary tiles if practicable, reconcile dates and vertical datum, and derive canopy/building height rasters. The two-dimensional projected footprint audit is not a substitute for that terrain model.
- [SOLWEIG](https://github.com/UMEP-dev/solweig) has published reference measurements from Gothenburg. Its mean radiant temperature and UTCI outputs require building/canopy elevations, meteorological forcing and assumptions about materials; the existing extended research branch already runs controlled SOLWEIG scenarios, not local field-calibrated predictions. Running its published field example would verify the library, not our Carlton planting model. No new SOLWEIG field comparison has been performed here. The static host does not serve the research Python API. A separate appropriately hosted thermal service or offline computed layers linked to precise inputs, with a visible uncertainty label, are future steps.
- [Burnley Melbourne irrigation experiments](https://zenodo.org/records/10972539) supply measured 2021–22 microclimate and soil data and UT&C-modelled fluxes. This is useful for validating an ecohydrology model against irrigated turf, **not** evidence of tree irrigation/cooling in Argyle Square. Distinguish aerodynamic air temperatures from radiant temperature and heat index. Use a disjoint observation holdout and report bias/MAE/RMSE when modeled and measured quantities truly match.
- [Council planting plan estimated delivery costs](https://mvga-prod-files.s3.ap-southeast-4.amazonaws.com/public/2024-07/JUL24%20FMC1%20AGENDA%20ITEM%206.1.pdf#page=5) are a possible region-specific budgeting reference; they are not per-species nursery quotes. The official [Cool Routes](https://data.melbourne.vic.gov.au/pages/visualisations-of-our-city/) project is a potential comparison lead. Neither has been incorporated or audited in detail in this branch.

Data attribution remains City of Melbourne (CC BY) for the existing municipal snapshot; see [Methods](METHODS.md). No municipal approval, field-verified planting feasibility, actual cooling, or safety claim follows from these results.
