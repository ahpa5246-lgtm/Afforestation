# Neural planting sketch

The review build now has an active neural feature, separate from the existing recommendation ranker. Open **Analyze → Sketch planting**, select a site and crown profile, and add up to six trees. The site picker can locate candidates on the 3D map; budget, irrigation, and spacing are checked on submission. Choose **Neural preview** for an approximate change map. Choose **Run SOLWEIG** to simulate that exact same layout under the same preset; both layers can then be toggled and their error compared. An input edit invalidates both displayed results. If the neural artifact is not available or does not match the model and site fingerprint, the physics mode remains available.

The neural preview is labeled in the map legend and status line. Neither sketch output is the optimization engine's selected recommendation or an accepted planting design. The sketch doesn't export a decision report. The previous planner and evidence reports continue to use SOLWEIG for final calculations; the regularized linear proposal ranker is unchanged.

## Model and evaluation

This NumPy network has two nonlinear hidden layers (24 and 16 units) plus a single output for the change in UTCI at each sampled cell. Its inputs include baseline UTCI, preset, coordinates, proposed canopy proximity, overlaps, and approximate projected shadow geometry. It is not a general climate model. The training labels are paired SOLWEIG runs on **86 different layouts** in the existing Carlton site, with one to six trees of the app's generic crown profiles. Both weather cases and every cell of one layout stay within the same split: **54 training, 14 validation, 18 test**. The metrics below are against the simulator, not observations. The same candidate site can appear in different combinations; the test does not evaluate transfer to new neighborhoods.

| Method | Test MAE across all cells | Test MAE where the simulated change reached 1°C UTCI |
| --- | ---: | ---: |
| No change | 0.1082°C UTCI | 4.2221°C UTCI |
| Regularized linear approximation using the same features | 0.4073°C UTCI | 0.9458°C UTCI |
| Two-hidden-layer neural surrogate | 0.0599°C UTCI | 0.2342°C UTCI |

The large no-change area can make whole-site scores look artificially easy; inspect the affected-cell figure as well. The 90th-percentile affected-cell absolute error was 0.4562°C UTCI. A tested layout is not a guarantee of point accuracy or a decision threshold: the display uses a +/-4°C color range for qualitative inspection, and the full thermal solver is the verification path.

The model is confined to this fixed site, these two weather presets (which share one solar timestamp), the validated candidate grid and generic profiles. It does not predict air temperature, citywide conditions, pollutants, or people’s health. No live measurements are used as labels.

```sh
.venv-eco/bin/python eco/train-heat-preview.py --out /tmp/heat-preview-replay.json
.venv-eco/bin/python -m unittest discover -s eco -p 'test_*.py'
ECO_URL=http://127.0.0.1:4174 npm run test:e2e -- --workers=1
```
