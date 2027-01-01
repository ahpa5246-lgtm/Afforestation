# Carlton weather-input sensitivity and tree-search comparison — 01 January 2027

**Post-submission research only.** Base: [18a254981ff40b081b63bcfb6769cbcd10149292](https://github.com/ahpa5246-lgtm/Afforestation/commit/18a254981ff40b081b63bcfb6769cbcd10149292), thermal-validation branch. The calculation code, constraints, geometry and contest/public deployments are unchanged. This report does not establish field efficacy, exact actual weather, municipal approval, or measured reductions in human heat stress.

## 1. Audit of primary observations, and why they cannot validate the model

City of Melbourne [Argyle Square ATMOS 41 historical archive](https://data.melbourne.vic.gov.au/explore/dataset/meshed-sensor-type-1/information/), [DataVic catalogue](https://discover.data.vic.gov.au/dataset/argyle-square-weather-stations-historical-data) and [CSV resource](https://discover.data.vic.gov.au/dataset/argyle-square-weather-stations-historical-data/resource/76f1ccd7-a2d5-4e0f-a775-de47ebb07c48), accessed 01/01/2027:

- API dataset total: 117,897 records. A grouped query returned only device `atmos41-32fc`, sensor name null; minimum timestamp 2021-12-17T05:42:16Z, maximum 2025-09-11T04:20:04Z. The archive describes weather stations at Argyle Square, but exact recorded location, mount height, temporal aggregation, calibration and logger transforms are not documented in the metadata. Coordinates and sensor name were null in all 11 selected records.
- City metadata license and license URL were null. DataVic displays `other-open`, without an explicit license URL/conditions. We do not redistribute the raw rows. The reproducibility script requests two small windows on demand, or reads a private cache supplied by the investigator.
- City field descriptions and units were null. The official [ATMOS 41 Integrator Guide](https://publications.metergroup.com/Integrator%20Guide/18171%20ATMOS%2041%20Integrator%20Guide.pdf) establishes *nominal device* output units: air temperature °C, RH %, wind m/s, incoming solar W/m², pressure kPa. That does not establish the archive's actual logger units or installed height. Plausibility filtering checks these units conditionally, including vapour pressure consistency with temperature/RH (±0.2 kPa).
- These records are not measured mean radiant temperature (Tmrt) or UTCI, nor measurements of the effect of new trees. The later pinned city geometry is not an exact historical reconstruction. Thus the following is an exploratory **weather-input sensitivity analysis**, not calibrated field validation.

## 2. Exhaustive single-tree weather sensitivity

**Predefined sample:** before retrieving rows or running rankings, select the 12:00–14:00 fixed AEST (UTC+10) windows on 15/01/2024 and 15/02/2024. For each, use the valid archive time nearest 12:30 (earlier wins a tie). Two secondary tests per window use the brightest row within that same window and nominal wind multiplied by 1.5 to probe uncertain wind assumptions. These secondary tests are scenarios, not estimates of wind at 10 m. Preserve the exact chosen UTC timestamp, including seconds; summer civil clock in Melbourne is AEDT (UTC+11), so the fixed-AEST window corresponds to 13:00–15:00 AEDT.

| Window | Complete plausible rows | Primary timestamp UTC | Brightest timestamp UTC |
|---|---:|---|---|
| 15/01/2024 | 4 of 4 | 2024-01-15T02:24:54Z | 2024-01-15T02:54:50Z |
| 15/02/2024 | 7 of 7 | 2024-02-15T02:21:29Z | 2024-02-15T03:22:31Z |

The production `thermal.solve` function runs SOLWEIG 0.1.0b104 at all 22 affordable site/profile combinations (11 screened locations, Compact/Medium), plus no planting, within AUD750 and 110 L per week. It uses 3,036 cells covering 12,144 m². No two trees are affordable under these caps. Two original controlled presets serve as comparison. Across eight scenarios, this produces 184 solver runs. The exact grid values govern the non-worsening check (mean, ≥32°C and ≥38°C areas); ranked relief uses the established 0.55/0.45/0.01 weighting, with full-precision mean rather than the rounded legacy score. It is dimensionless and specific to these chosen objectives.

The combined highest-ranking option is the same Medium profile at local (-34,-64) in all four scenario pairs. It uses AUD750/110 L/week under the assumed profile budget; not a botanical specification or nursery quote. The top single case differs in the original warm preset. The effect size changes dramatically with weather:

| Scenario | Mean modelled UTCI before → after (°C) | Modelled relief (°C UTCI) | Area ≥32°C before → after (m²) | Area ≥38°C before → after (m²) |
|---|---:|---:|---:|---:|
| Jan primary | 28.059 → 28.044 | 0.0144 | 0 → 0 | 0 → 0 |
| Feb primary | 18.567 → 18.553 | 0.0142 | 0 → 0 | 0 → 0 |
| Jan brightest row | 31.791 → 31.720 | 0.0713 | 5,312 → 5,200 | 0 → 0 |
| Feb brightest row | 22.967 → 22.878 | 0.0895 | 0 → 0 | 0 → 0 |
| Jan primary, wind ×1.5 | 27.823 → 27.809 | 0.0142 | 0 → 0 | 0 → 0 |
| Feb primary, wind ×1.5 | 17.649 → 17.635 | 0.0140 | 0 → 0 | 0 → 0 |

The first two selected archive-conditioned simulations have **no modelled strong heat stress before planting**, and the change in mean UTCI across the full assessment mask is only about 0.014°C. These tiny model differences cannot support a practically significant real-world benefit claim. The brighter January condition has 112 m² less modelled strong-heat area, while brighter February has none at baseline. The 1.5× wind assumptions did not change the leading candidate for these two dates. The fixed original hot/warm combined selected option has a substantially larger score than the primary two windows; do not extrapolate that ranking or effect beyond this small test. Results do not prove that any tree causes the predicted change in actual weather, or that planting is worth its cost on a mild day.

[Complete derived results](argyle-weather-sensitivity.json) record every option, score, constraints, threshold areas, local warming diagnostics and source timestamps; no original weather readings are bundled.

## 3. Independent algorithmic comparison motivated by TreePlanter

Wallenberg, Lindberg and Rayner (2022), [TreePlanter v1.0](https://doi.org/10.5194/gmd-15-1107-2022) compares greedy and hill-climbing tree placement to reduce Tmrt using SOLWEIG-derived weather and geometry. The official [test data DOI](https://doi.org/10.5281/zenodo.4616770) is Gothenburg municipal geodata and SMHI weather station 92513, with CC BY 4.0 confirmed through [DataCite](https://api.datacite.org/dois/10.5281/zenodo.4616770). The Zenodo record API and the [named tutorial ZIP](https://umep-docs.readthedocs.io/projects/tutorial/en/latest/Tutorials/IntroductionToTreePlanter.html) download returned HTTP 403 here. Therefore **we did not run or reproduce the published TreePlanter benchmark**, nor copy its GPL source or claim competing model accuracy.

Instead an independently implemented, controlled search comparison uses the same Carlton candidate set, the same two fixed Medium tree profiles, declared budget AUD1500 and 220 L/week, and the same two original illustrative weather presets for every method. The common score is average mean Tmrt relief across the whole 3,036-cell mask and both scenarios, recomputed using full SOLWEIG physics for each layout. This objective is analogous, but **not identical** to the publication's shadow-raster objective. Valid tree pairs are independently screened with the same spacing rules. The two Medium trees each have assumed 4.5 m radius and 7 m tall crown; all 55 distinct pairs fit this grid.

| Method | Unique queried layouts (including singles when used) | Best mean modelled Tmrt reduction (°C) | Gap vs pair enumeration |
|---|---:|---:|---:|
| Static greedy (rank individual trees, then take a compatible second) | 12 | 0.47064 | 0 |
| Dynamic greedy (first best single, then best feasible second given that first) | 21 | 0.47064 | 0 |
| Multi-start hill climb (best one-site swap until no further improvement; four deterministic starts) | 60 | 0.47064 | 0 |
| Exact enumeration (all feasible pairs) | 55 | 0.47064 | 0 |

All methods chose (-34,-64) and (6,16), so the cheaper static greedy search reached the full pair-grid optimum in this case. Hot preset mean Tmrt: 45.6867 → 45.1773°C; warm preset: 38.1867 → 37.7548°C. The test evaluates 11 singles and 55 pairs under both presets, plus baseline (134 physics runs total). Algorithm query counts are logically independent; actual execution reused cached values. This case does **not** demonstrate superiority of our algorithm over TreePlanter, a general greedy optimum, time savings in all cases, or an independent physical validation. More complex layouts can have interactions: the synthetic regression explicitly contains a greedy trap where hill climb and enumeration prevail.

[Complete derived Tmrt search results](tmrt-search-comparison.json) with every evaluated layout.

## 4. Rerun the research

From this branch, use a fresh virtual environment, without modifying the submission version:

```bash
python3 -m venv .venv-eco
source .venv-eco/bin/activate
pip install -r eco/validation-requirements.txt
pip install -r eco/requirements-hosted.txt
PYTHONPATH=eco:research python -m unittest discover -s research -p 'test_*.py'
PYTHONPATH=eco python research/replay-argyle-weather.py > reproduced-weather.json
PYTHONPATH=eco python research/compare_tmrt_layouts.py > reproduced-tmrt.json
python -m unittest discover -s eco -p 'test_*.py'
```

The scripts verify Git blob hashes of seven calculation/data files against the exact base commit before calculating. Raw data may change at the remote endpoint, and SOLWEIG versions/CPU/GPU may affect least-significant results. The source is not licensed explicitly enough to redistribute raw records. Preserve the limitations. Use the separate independent prior SOLWEIG field-fixture audit for actual Tmrt model error; neither of these two new sensitivity/search benchmarks validates Carlton field temperatures.
