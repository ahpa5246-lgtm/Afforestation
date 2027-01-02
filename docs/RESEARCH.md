# Melbourne inventory and fixed-layout trials

[Open the atlas](https://verdantiq-carlton-film.amazingatlas8.chatgpt.site/research/) · [Inventory](../public/research/inventory.json) · [Trial data](../public/research/trials.json)

## Ten comparisons and changes

These are design comparisons with public projects. No external model has certified the output.

| Reference | Gap in the original baseline | Change and check |
| --- | --- | --- |
| [Great Expectations](https://github.com/great-expectations/great_expectations) | A successful download alone could conceal incomplete data. | The importer checks licence, count, unique IDs and coordinate bounds before writing. Tests pin missing values. |
| [Datasette](https://github.com/simonw/datasette) | A municipal snapshot was buried in scene data. | Filter individual observations by precinct, setting or text, then page through matching records. |
| [DuckDB](https://github.com/duckdb/duckdb) | City-scale analysis would duplicate long text fields. | Dictionary encoding stores labels once. Counts run locally in the browser. No database server or DuckDB dependency. |
| [Leaflet](https://github.com/Leaflet/Leaflet) | The 3D pilot could not show citywide distributions. | A north-up canvas fits the selected records with longitude scaled by latitude. Inspect individual coordinates in the table. |
| [Turf](https://github.com/Turfjs/turf) | Reusing locations outside the tool required manual conversion. | Export separate GeoJSON feature collections for inventory and proposals. A known London Plane checks longitude-first order. |
| [pvlib](https://github.com/pvlib/pvlib-python) | One solar position obscured time dependence. | Fix the clock to UTC+10 and sample three times per date. The baseline tests cover UTC rollover. |
| [DSPy](https://github.com/stanfordnlp/dspy) | Layout selection and evaluation used identical conditions. | Separate the design objective from scoring on other dates. Check for disjoint time sets. |
| [OpenAI Evals](https://github.com/openai/evals) | A single headline concealed regressions. | Replay a fixed scenario matrix. Verify resource use and recalculate every test score from saved sites. |
| [InterpretML](https://github.com/interpretml/interpret) | Mixed profiles confounded placement and crown choice. | Include a medium-only comparator, an unchanged-profile relocation and a signed difference for every hour. |
| [TreePlanter](https://gmd.copernicus.org/articles/15/1107/2022/) | Greedy picks were irreversible. | Search all feasible one-tree moves, accepting only strict gains in pooled shade. Verify the design score never decreases. |

The [Open Source Guides maintenance practices](https://opensource.guide/best-practices/) inform the documented refresh procedure and automatic checks. The AI references guide evaluation design. VerdantIQ uses deterministic calculations and does not train a language model.

## Reproduction

Run `npm ci`, `npm test`, `node scripts/replay.mjs`, then `git diff -- public/research/trials.json`. Expect no diff with unchanged inputs. Run `npm run build` and `npm run test:e2e` with Chromium installed. The existing CI runs both suites. To regenerate the original 24-case, single-time benchmark use `node scripts/benchmark.mjs` after running tests. Timing values depend on hardware. The public film planner has its own 45-case benchmark and different implementation.

The [City of Melbourne inventory](https://data.melbourne.vic.gov.au/explore/dataset/trees-with-species-and-dimensions-urban-forest/) is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Catalogue modification date 22 September 2025. The atlas stores 82,064 records across 20 precinct labels with 680 distinct scientific labels. These include unresolved taxa and synonyms. Counts are not taxonomic richness estimates. Of these records, 44,863 have no diameter. Never infer age from placeholder planting years.

Run `python3 scripts/inventory.py` for a new release or pass a CSV export and catalogue JSON as two positional arguments. Review changed counts and licence before updating pinned tests. The original CSV digest, source URL, field order and dictionaries are embedded in inventory.json. The first four entries per row are ID, longitude, latitude and raw diameter. Later entries index the dictionary for their field. Coordinates are rounded to six decimals. This snapshot does not replace the independently collected Carlton geometry.

## What the trial supports

The [model](METHODS.md) uses a 2 m grid. For each of 35 resource pairs, each strategy selects one layout. The pooled search counts unique cell and time pairs across 12 design times. Relocation starts with the January single-time plan and preserves its exact profile sequence. The 12 evaluation times use February, May, August and November. Scores are sums of unique shaded cell areas per instant, with existing shade excluded. Design totals sum 12 snapshots and should not be read as land area. Local coordinates are metres east and south of the stored origin.

At AUD 8,000 and 350 L/week the mean added areas are 175.7 m² uniform, 180.3 medium only, 199.0 single time, 199.7 seasonal and 199.7 relocated. Relocation beat Single time in 30 scenarios and tied in five with zero water. Compared with Seasonal it won once, tied 31 times and lost three times. An initial search starting from Seasonal tied Seasonal throughout, so the released experiment tests relocation from Single time. These exploratory comparisons reuse the same site and model. Test dates differ from design dates, but the results informed development. Independent replication is still required.

[Ziter et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC6462107/) measured air temperature at multiple spatial scales. [Schwaab et al.](https://www.nature.com/articles/s41467-021-26768-w) analysed satellite surface temperatures across climates. Neither justifies translating these shade scores into degrees of local cooling. Field validation needs time-matched observations at planted and control sites, measured crowns and a prespecified error metric.
