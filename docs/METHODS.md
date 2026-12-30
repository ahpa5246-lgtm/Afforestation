# Methods and provenance

## Observed source data vs. modeling choices

The default snapshot covers a nominal 560 × 560 m window around 144.965761° E, 37.803148° S. Whole features touching the window may extend past it. Polygon rings are preserved and converted to a local east/south metre approximation; coordinates are rounded to 0.01 m for file consistency, which does not imply survey accuracy. Raw building elevations and derived offsets are used to place simplified extrusion tiers over a flat reference plane. There is no topographic terrain correction.

| City of Melbourne Open Data layer | Source rows | Interpreted as |
| --- | ---: | --- |
| [2020 Building Footprints](https://data.melbourne.vic.gov.au/explore/dataset/2020-building-footprints/) | 921 | Footprint outlines and extrusion metadata, including tiers; not 921 unique buildings |
| [Trees with species and dimensions](https://data.melbourne.vic.gov.au/explore/dataset/trees-with-species-and-dimensions-urban-forest/) | 685 | Tree locations and inventory attributes; tree mesh size is stylized, not a measured height |
| [Tree Canopies 2021](https://data.melbourne.vic.gov.au/explore/dataset/tree-canopies-2021-urban-forest/) | 723 | Historical mapped crowns, not current shade |
| [Road corridors](https://data.melbourne.vic.gov.au/explore/dataset/road-corridors/) | 119 | Road polygons used for exclusion and context |

Attribution: City of Melbourne Open Data Team. Dataset metadata identifies the license as CC BY; check each linked record for its terms. Changes made here: spatial subset, field selection, local coordinate transform, rounding, and display styles. The snapshot's retrieval date and link records are embedded. Refresh with `python3 scripts/fetch-data.py`; inspect changes before replacing competition evidence.

## Model
- Fixed Australian Eastern Standard Time (UTC+10). SunCalc supplies elevation and azimuth. This intentionally does not follow daylight saving time. Shadows are not computed below the horizon.
- A modeled extrusion casts a horizontal displacement of height / tan(solar elevation), directed away from the sun. Each declared building interval is projected from its lower modeled elevation `y` to its upper `y+h`; empty space beneath an elevated tier is not treated as solid. The footprint sweep is sampled. `y` is derived from municipal absolute elevations using a flat reference plane, not surveyed clearance or reconstructed terrain. See [independent GEOS validation](SHADOW_VALIDATION.md). Historical canopy polygons are projected from a nominal 6 m plane, not measured tree heights. Low sun angles can project shadows from outside the dataset; edges and near-horizon scenarios should not be treated as complete.
- Study rectangle is an illustration around Argyle Square, not a surveyed park boundary. Approximate ground area = 4 m² per unique cell. Existing shade is masked before new shade is counted. Georeferenced points are proposed only on a spaced grid away from mapped buildings, roads, existing tree trunks and canopy. The filter does not establish legal or field feasibility.
- The three profiles (compact, medium, broad) use transparent assumptions from `src/model.js`: approximate height and crown radius, AUD cost, and litres/week allowances. They are **not** species-specific irrigation calculations or measured biological values.
- Greedy planning uses uncovered shade cells divided by the square root of the product of scenario cost and water allowance. The baseline uses Medium trees in a farthest-first layout on the same site grid. Both use the same budget, water and spacing rules; the baseline does not use shade gain for selection.
- Rendered lighting and mesh shadows are stylistic; the colored grid and reported units convey the analytical model.

## Not established
No textured 3D photomesh, heat or thermal-comfort prediction, terrain heights, licensed irrigation calibration, utility clearances, traffic exposure, or real-world before/after trials. Before acting on a recommendation, check parcel and utility constraints and validate shade at known points with field observations or a higher-fidelity model. No claims about field cooling, exact planting suitability, or global optimality.
