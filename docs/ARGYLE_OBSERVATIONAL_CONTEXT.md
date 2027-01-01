# Carlton field observations: what the city data can establish

**Research supplement, 01/01/2027.** This is descriptive, same-site field evidence, not a field validation of the VerdantIQ numerical model or of newly planted trees. Neither the competition snapshot nor the research deployment was altered.

## Local microclimate archive

The [City of Melbourne park pilot](https://participate.melbourne.vic.gov.au/emerging-tech-testbed/data-park) describes four Netvox temperature/humidity stations. The [municipal readings archive](https://data.melbourne.vic.gov.au/explore/dataset/meshed-sensor-type-2/information/) contains 105,097 records; the [device reference list](https://data.melbourne.vic.gov.au/explore/dataset/melbourne-testbed-devices-reference-list/information/) identifies Bench Hub (r712-a7f7), Elm (r712-a7f8), Remix (r712-a7f9) and Gum (r712-4e85). These are station/location labels, not replicated experimental treatments.

Preselected comparison: all four stations over January and February 2024 (local AEDT), matching by local hour, with a maximum 10-minute difference between the earliest and latest readings. Valid readings must have finite nominal ambient temperature in [-5,55] and humidity in [0,100]; drop unknown IDs, out-of-window rows, missing/range errors. In duplicate device-hours take the earliest observation, using numeric values as a stable tie-break. No imputation, no interpolation. Report all six station pairs in the machine-readable aggregate, whole-day, 10:00–16:59 and hot-day (median of the four readings ≥30, same hours) subsets. A daily median of within-day pairwise differences is also provided to reduce the influence of densely sampled days.

- Export contains 4,781 rows, no range exclusions or duplicated device-hours. 670 of 1,440 potential local hours have all four observations; all are within 10 minutes, **none within 5 minutes**. The 46.5% matched coverage means missingness can bias descriptive contrasts.
- Daytime all-four pairs: 110 hours across 31 days in January, 77 hours across 26 days in February. Median Elm-location minus Gum-location readings: -0.545 and -0.630 in nominal °C; median of daily medians -0.570 and -0.643. Hot subset has just 6 and 15 matched hours (3 and 6 days); corresponding hour medians -0.205 and -0.420. Report the small subset, not an extrapolation.
- The field metadata does not specify units, calibrated accuracy, mounting height, changes to location, radiation shielding or raw-data redistribution rights. Temperature in Celsius and RH in percent are **nominal assumptions** consistent with the device type and values. No raw rows or public photographs are copied into this repository or browser bundle. Aggregates are descriptive only.
- Four stations are four locations, not independent samples of species. Shade, walls, pavement, watering, instrument offsets and time skew are confounders. The current planner must not promote Elm over Gum or alter a species coefficient on this basis. Temperature here is ambient air temperature; it is not mean radiant temperature or UTCI. The current SOLWEIG strategy compares radiation/UTCI under specified bulk air conditions and does not predict the location-level air temperature contrast that was measured. A local field-model score therefore cannot be computed from these readings.

Reproduce with the JSON export URL in [the derived summary](argyle-microclimate-summary.json). Save the export privately, then run:

```sh
python research/analyze_argyle_microclimate.py /path/to/export.json
python -m unittest discover -s research -p 'test_argyle_microclimate.py'
```

The SHA-256 of the canonical sorted rows is in the derived summary to identify the input snapshot. The archive's field license and units are not populated; use only cited derived statistics, not a redistributed dataset.

## Photographic archive: candidate for future validation, not scored

The council's [17 November 2021 Argyle Square Place Audit](https://hdp-au-prod-app-com-participate-files.s3.ap-southeast-2.amazonaws.com/4216/4793/0097/Argyle_Square_211117_A.pdf#page=23) (printed page 17, PDF page 23 in the downloaded 35-page original, SHA-256 f3d988d6a73590a4706c3064b09e13a08b9c1aa156a396ee17f741b6c8e756bf2) shows daylight on Piazza Italia patterned paving and shadows on paving/seating at 10:17 and 10:25 local time. These are 09:17 and 09:25 on the model's fixed AEST clock if the printed times are civil Melbourne time. That clock assumption must be checked. The inventory map on p.25 depicts the stage, paving and seat clusters. The stage/formal plaza lies near the northern edge or beyond the narrow JS shade-planner mask (z≥-72); the thermal raster is wider, but its reported pedestrian mask is not the full plaza. No camera pose, survey control points or exact photographed ground-pixel coordinates were supplied. Matching approximate bench groups to a more recent furniture inventory does not justify a quantitative classification or accuracy claim.

Future preregistered test: obtain independent ground-control landmarks and historical geometry, register the photographs without looking at model predictions, label illuminated and shaded paving polygons away from ambiguous edges, convert civil time if confirmed, evaluate all fixed test locations and report the excluded fraction, confusion matrix and positional uncertainty. Do not tune the geometry to these two frames and then claim out-of-sample validation.

**Product use:** present the actual local location contrasts, coverage and caveats in Research evidence. Keep them separate from the computed intervention outcomes and the external Gothenburg Tmrt replay. This guides future calibration with colocated radiation, temperature and soil measurements, rather than turning a small observational comparison into a false species ranking.
