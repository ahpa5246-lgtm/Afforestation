# Carlton resilience planner

Open **Analyze → Plan planting** after starting the [Python review service](ENVIRONMENTAL_PILOT.md). The original shade workspace continues to work on static hosting. This is one bounded Carlton study, not a service that predicts the climate or pollution of arbitrary cities.

## How the recommendation works

1. The budget, weekly irrigation cap and crown profile constrain the same 27 provisional planting sites as the thermal pilot. Profiles are assumptions, not named species. Each layout is validated server-side for cost, water, coordinates and spacing.
2. The planner compares the existing site and geometry-derived reference layouts with up to two alternatives from a seeded search over 40 generated orders (duplicate or impossible layouts are removed). A small supervised estimator only orders the search candidates; it does not provide the temperatures, maps or recommendation. Geometry-based ordering is used if the artifact is missing, mismatched or not admitted by validation, or if the budget and irrigation limits exceed the training envelope (AUD 17,000 and 2,300 L/week).
3. SOLWEIG recomputes every shortlisted layout in hot-sunny and warm-breezy conditions. Recommendations must improve the combined objective and may not worsen any of mean modeled UTCI, area ≥32°C UTCI or area ≥38°C UTCI in either preset. The heat objective averages the two presets equally; the area fractions carry 55% and 45% relative weights, plus 0.01 per degree of mean relief. In water mode, the planner chooses the least weekly irrigation among eligible tested plans retaining at least 80% of the largest combined modeled relief. Canopy mode chooses the largest net new crown footprint among layouts passing the same heat check, on the same park and footpath cells. Additional cover is the union of the historical 2021 canopy cells and the modeled mature-sized crown discs minus the historical cells; overlaps count once. This is **not** an optimum over all possible sites or weather.
4. Switching displayed weather or choosing a different layout changes the 3D overlay without another model run. The change layer is the selected cell minus its same-weather existing baseline (teal: lower, orange: higher, gray: unchanged; color saturation at ±4°C UTCI). A plan can pass the aggregate non-worsening screen while warming individual cells. The export includes coordinates, resources, canopy and both modeled weather runs.

A zero or insufficient budget returns the existing district and genuinely unchanged results. Remaining modeled heat is not translated into an unsupported quantity of trees to plant. Irrigation is a resource constraint, not a model of evapotranspiration. No mortality, flooding, annual climate, air-quality intervention or safety assertion is inferred.

## Model validation

The reproducible trainer generates **200 distinct layouts** and runs SOLWEIG on each for both presets. It builds 28 features from simplified projected crown and shadow footprints, geographic subareas, baseline heat exposure and resource inputs. It compares a geometry score, regularized linear regression, and a NumPy multilayer perceptron with 12 hidden tanh units. Layouts are seeded and grouped before splitting: 120 for training, 40 for admission, 40 untouched for evaluation. No layout is shared across splits. The admission rule requires lower validation error and no worse pair ordering than the simpler admitted estimator; the test split is reported, not used in fitting or switching. The exact metrics and admitted estimator are available in [the versioned artifact](../eco/planner-model.json). A source fingerprint binds it to this pilot and rejects a mismatched dataset or model definition.

These are holdout **simulations** on new layouts in the same district, not validation on another city or measured street conditions. Reusing the estimator outside this footprint is unsupported.

```sh
.venv-eco/bin/python eco/train-planner.py
.venv-eco/bin/python -m unittest discover -s eco -p 'test_*.py'
ECO_URL=http://127.0.0.1:4174 npm run test:e2e
```

### Reproduced Carlton result

| Ranking candidate | Held-out mean absolute error (unitless objective) | Held-out correct pair ordering |
| --- | ---: | ---: |
| Geometry heuristic | 0.0007729 | 96.53% |
| Regularized linear model (admitted) | 0.0003695 | 98.59% |
| 12-unit neural network (experimental) | 0.0005199 | 98.46% |

The linear model also led on the separate admission split. It is the default because it reduces held-out magnitude error by about 29% versus the neural network, with marginally better ranking. The neural model and its weights remain reproducible, but are not used by the normal planner. None of these percentages measures field accuracy.

An [additional 64-layout shortlist check](FEATURE_VERIFICATION.md#additional-shortlist-audit-64-disjoint-layouts) compares both learned rankers against fully simulated test pools, separate from all training and prior test layouts.
