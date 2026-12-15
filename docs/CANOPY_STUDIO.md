# Canopy loss studio

Use the same [review service](ENVIRONMENTAL_PILOT.md). Open the three-dimensional Command deck. The left rail opens three tools: **Layers**, **Analyze** and **Observe**. Layers controls the canvas; Analyze opens the shared tray containing Canopy loss, and Observe opens station observations separately. In the City geometry view, **Holographic survey** applies a dark grid and cyan building outlines to the existing geometry. It does not recolor heat values or change the simulator.

Design references: [Figma's left sidebar](https://help.figma.com/hc/en-us/articles/360039831974-Explore-the-navigation-bar-and-left-sidebar) for the tool rail and structured layer visibility; [ArcGIS Urban](https://doc.esri.com/en/arcgis-urban/latest/get-started/get-started-what-is-urban.html) for the 3D scenario and indicators; Japan's [PLATEAU VIEW](https://www.mlit.go.jp/plateau/en/) for thematic overlays directly on city models. Original app styles and code; no source images are bundled. Holographic survey is optional and distinct from photogrammetry.

## What is simulated

- The baseline is the **2021 municipal canopy footprint**, sampled on a **2 m** raster within the **256 × 256 m** modeling context. It is not present-day tree cover. Loss applies to the canopy **area** in this context, not the number of trees or a prediction of which trees fail.
- The **square-first** and **eastern-edge-first** selections remove exact rounded numbers of existing canopy cells ordered by distance to fixed local points. These are deliberate synthetic shocks over observed baseline geometry, not maps of risk from any real event. Non-canopy cells are untouched. Before/after tree views retain the grass and use the solver's explicit study bounds. Partial loss suppresses illustrative inventory crowns overlapping removed cells; complete loss hides all illustrated trees in the simulation extent, including trees not individually represented in the 2021 raster. Trees outside the extent stay visible. This is a display approximation, not a change to municipal records or a prediction for specific trees. Heat colors are a separate, optional view.
- Each run recalculates [SOLWEIG UTCI](https://umep-dev.github.io/solweig/guide/thermal-comfort/) while holding wind, humidity, ambient air temperature, solar forcing and buildings fixed. The colored delta is change in **pedestrian thermal stress**, not change in ambient air temperature. The two weather presets are controlled experiments and the layers are not emergency nowcasts.
- Equal-area indicators compare 3,036 cells (12,144 m²) inside the park and on mapped footpaths. Area newly crossing 32°C or 38°C UTCI counts only the cells crossing upwards, and can differ from the net change in area over that threshold. Local peak buttons move the camera to the strongest sampled value within the selected subset; a peak is not representative of the whole area.
- Exposure areas describe places, not people. [Victoria's Department of Health](https://www.health.vic.gov.au/environmental-health/extreme-heat-information-for-clinicians) identifies groups more vulnerable to heat. The app does not infer group locations, visitor flows or health outcomes. To estimate exposure for specific groups, use independent pedestrian/activity observations and appropriate geographically aggregated data with explicit uncertainty; estimating health outcomes additionally needs validated health relationships, duration and indoor exposure. [Carlton census context](https://www.abs.gov.au/census/find-census-data/quickstats/2021/SAL20495) has a larger spatial extent and is not multiplied by the map results.

## Checks

```sh
.venv-eco/bin/python -m unittest discover -s eco -p 'test_*.py'
ECO_URL=http://127.0.0.1:4174 npm run test:e2e -- --workers=1
```

### Reproduced counterfactuals

| Controlled scenario | Historic canopy removed | Mean UTCI change | Newly ≥38°C UTCI | Surrounding footpaths mean change |
| --- | ---: | ---: | ---: | ---: |
| Hot, square-first, 0% | 0 m² | 0.00°C | 0 m² | 0.00°C |
| Hot, square-first, 30% | 3,924 m² | +2.68°C | 4,180 m² | +0.07°C |
| Hot, eastern-edge-first, 30% | 3,924 m² | +1.54°C | 2,308 m² | +1.33°C |
| Warm, square-first, 30% | 3,924 m² | +2.32°C | 0 m² | +0.07°C |

In the warm run, 2,372 m² newly reached 32°C UTCI instead. Equal removed area can have a different footprint of pedestrian exposure. Neither the measured air temperature nor the occupancy of these cells is estimated by this table.
