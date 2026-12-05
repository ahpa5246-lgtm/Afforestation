# Decision reports

VerdantIQ turns a displayed analysis into a printable map brief. No new workspace tab, API credential, generative text service, upload or data copy is required. The report uses the exact completed scenario already held by the page and is read-only.

1. Open **Analyze** and display a planting plan, canopy-loss result or daylight shade plan.
2. Select **Decision report** in the map status bar. The selected preset and layout (including alternatives and refused recommendations) are named explicitly. On thermal reports, both maps share one extent and UTCI legend; the difference overlay on the interactive map does not change the comparison baseline. Maps visualize the delivered two-decimal heat grid; aggregate threshold metrics come directly from the model before display rounding.
3. **Print / Save PDF** uses the system print dialog. The A4 decision sheet gives the comparison, limits and source links. A planting scenario adds a separate numbered appendix; **Download sites CSV** lists those same WGS84 coordinates, assumed resources and generic crown dimensions for field checking. The existing GeoJSON export remains available for GIS.
4. When the map is cleared or no valid result is available, the report is not offered. Changing inputs removes an obsolete report. No-daylight solar calculations cannot print a heat claim, and a zero-dollar or unaffordable layout remains a report with zero trees, not simulated relief.

## What was reviewed and applied

This is a targeted comparison of the projects already identified, not a claim that all published urban tools were audited. Public project pages do not necessarily make their source code open. The browser report uses original implementation; no third-party proprietary layouts or generated grant language were pasted into it.

| Reference | Lesson applied or deliberately deferred |
| --- | --- |
| [infrared.city Buildathon winners](https://slides.infrared.city/buildathon-winners-2026/) | Renovation Map Toolkit and CoolSpend show that an environmental metric alone is not a decision: the report puts cost, water, actual modeled change and remaining exposure together. Detour emphasizes the pedestrian context, so the report separates square and surrounding footpath means, not an inferred route. Climate Planner reinforces clear distinctions between a time-specific model and observed conditions. |
| [ReLeaf](https://devpost.com/software/releaf-6npj2a) | Connect the visual scenario to a useful next step. Here that means a reviewable decision brief and numbered field schedule, not an invented grant or return on investment. |
| [Canopy](https://devpost.com/software/canopy-8j346w) | Heat and shade matter along pedestrian paths. Show the limited mapped footpath subset explicitly. Do not claim navigation coverage where we lack a connected walking network or current measurements. |
| [CoolCity](https://devpost.com/software/coolcity-ai-powered-urban-heat-mitigation-equity-planner) | Keep evidence and model inputs visible. Do not assign heat outcomes to demographic groups without defensible local exposure data. The entry is a peer example, not claimed here as an overall winner. |
| [QUEÑARIS, NASA Space Apps](https://www.nasa.gov/learning-resources/stem-engagement-at-nasa/nasa-announces-2025-international-space-apps-challenge-global-winners/) | Geospatial evidence can point to a practical intervention. Satellite-based canopy change and fire detection are separate work, not silently extrapolated from the pilot. |
| [QGIS print layout](https://docs.qgis.org/3.44/en/docs/user_manual/print_layout/create_output.html), [SOLWEIG](https://github.com/UMEP-dev/solweig), [Project PLATEAU](https://www.mlit.go.jp/plateau/en/) | Use consistent side-by-side map layouts and print units; preserve physics-based outcomes and distinguish the 3D city representation from analytics. |
| [ArcGIS Urban comparison reports](https://doc.esri.com/en/arcgis-urban/latest/help/help-create-scenario-comparison-report.html) | Separate the decision artifact from the GIS data and make the baseline and scenario labeling explicit. This is a product reference, not a code dependency. |

## Verification checklist and limits

- Compare the report’s selected layout, weather, resource totals, and numbered sites to the map and GeoJSON.
- Exercise the actual printable PDF, not just the Print button. A completed planting test should have the summary followed by the matching site schedule.
- Use the small-budget case, a counterfactual canopy-loss case, the static solar fallback, and phone-width controls. Test dismissal and restoration of keyboard focus.
- The review build is not a public launch. Before expanding scope, collect independent field observations of outdoor heat and pedestrian use, and test against another date or season. A report never turns simulation into observed impact or planning approval.
