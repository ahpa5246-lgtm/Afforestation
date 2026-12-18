# Compound weather experiment: what changed, what did not

Open **Planting plan → Simulate heat, dry air and less water together**. Sliders update the air vapor pressure deficit and water allowance immediately. **Simulate on map** runs SOLWEIG, then the view lets you switch between the existing district and the tested planting layouts. Changing assumptions invalidates the old result; it does not repaint an old prediction as a new one.

| Control | Direct model effect | Not inferred |
| --- | --- | --- |
| Air temperature (20–45 °C), RH (5–95%), wind (0.5–15 m/s) | All three are passed to the same SOLWEIG instant for every layout. Air drying demand uses [FAO-56 Eq. 11](https://www.fao.org/4/X0490E/x0490e07.htm). UTCI is mapped over the district. | Actual weather now, local airflow, change in air humidity caused by trees, soil moisture or wind damage. |
| Irrigation shortage (0–100%) | Reduces the entered weekly irrigation limit before proposing and validating sites. Recalculates feasible layouts; no new trees are allowed at 100%. | Drought duration, survival, evapotranspiration, or soil-water balance. |
| Same locations, different layouts | Up to three geometric candidate layouts, generated under the remaining water and budget, plus no new planting. SOLWEIG compares them under identical weather. A recommendation must improve at least one modeled heat metric without worsening another. | Global optimum, measured relief, arborist approval, or calibrated site-specific species choice. |

The 3D shapes are illustrative. The cost and water profiles represent nursery saplings under planning assumptions, **not** a measured watering rate or a timeline to mature shade. A single fixed solar exposure (780 W/m² on 21/01/2026 14:30 AEST) is used to hold date, radiation, existing trees and the modeled geometry constant. Air temperature/humidity/wind are uniform inputs; only the heat overlay varies spatially. The model does not show a spatial soil-drought map.

A hot, dry, windy scenario is not a fire alert: [Victoria CFA](https://www.cfa.vic.gov.au/warnings-and-restrictions/fire-bans-ratings-and-restrictions/total-fire-bans-fire-danger-ratings/bans-ratings-faqs/bans-and-ratings-frequently-asked-questions) also describes fuel and recent rainfall/vegetation and soil dryness as inputs to official district ratings. This experiment does not model fire ignition or spread, flood runoff, or rainfall feedbacks. A [paired watershed study on China's Loess Plateau](https://www.nature.com/articles/s41598-018-21362-5) supports checking soil-water costs of some afforestation; it does not establish that a specific planting program caused floods in nearby cities.

## Verification

The Python parity test compares the custom slider defaults against the unchanged hot preset over every sample. Other checks exercise all three weather variables, strict input bounds, cap enforcement, and rejection of worse layouts. The browser integration runs real SOLWEIG with defaults and combined stress, checks that the map changes, and confirms that 100% loss of irrigation leaves no proposed trees while the heat overlay still renders.

The software does not change the operational settings or publish new results to Render.
