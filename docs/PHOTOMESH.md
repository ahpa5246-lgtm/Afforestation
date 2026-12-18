# Melbourne Operations — photographic and analytical layers

The City workspace opens in the walkable City model. Select Photomesh to stream the City of Melbourne’s May 2020 photographic mesh. The two official public I3S SceneServer layers are `Melb_Uni_WGS84` (Carlton and the university area) and `CBD_WGS84`. Their geographic extents were checked against the study point and the CBD. Camera presets and numbered planting proposals use longitude/latitude at the pilot site.

- [Municipal dataset and imagery provenance](https://data.melbourne.vic.gov.au/explore/dataset/city-of-melbourne-3d-textured-mesh-photomesh-2020/information/)
- [Victorian data catalogue and CC BY 4.0 terms](https://discover.data.vic.gov.au/en_AU/dataset/city-of-melbourne-3d-textured-mesh-photomesh-2020)
- [Official layer configuration](https://www.arcgis.com/sharing/rest/content/items/a34258fd50d840b38a8ae37948bc1aad/data?f=pjson)
- [CesiumJS I3S documentation](https://cesium.com/learn/cesiumjs/ref-doc/I3SDataProvider.html)

Data credit: City of Melbourne, May 2020 capture, CC BY 4.0. VerdantIQ streams the originals and adds camera presets and separate scenario markers. This is not an endorsement. Some Melbourne I3S layers start with an empty hierarchy. The pinned Cesium compatibility adapter expands only those bounded index nodes, before ordinary view-dependent streaming begins. It does not change the source geometry. The Cesium runtime is taken from the pinned npm dependency and served by the app; the municipal mesh is streamed from the city's ArcGIS endpoints. No Cesium ion API key, paid basemap, or secret is configured. Municipal service availability and technical terms are not a production SLA. A commercial deployment should review licensing/hosting and use a controlled, versioned data asset rather than depend on this public service.

## Decision boundary

Photogrammetry includes the visible terrain, buildings and trees from the capture. It is a **visual reference**, not today's city, and is not used to calculate shade. The measured source inputs, simplified analytical model, resource constraints, and numerical validation are unchanged. In Photomesh mode, numbered pins are horizontal proposal locations clamped to the nearest rendered 3D tile surface when available. They are not surveyed levels or green lighting claimed as added shade. Select Shade analysis to inspect the actual modeled results and use the Scenario engine to edit budget, time and irrigation limits or export GeoJSON.

If WebGL or the public imagery stream fails, the status labels the failure and the analytical workspace remains available. The municipal snapshot is independent of the 3D service. Planning proposals need field measurements, utilities/soil checks, and landowner or municipal approval. Do not sell the current review build as validated siting or cooling software.

## Resource profile

Starts the Cesium runtime only when Photomesh is selected. Follows view-dependent I3S levels of detail, caps render resolution, disables rendering when the view is inactive, and exposes no fake data when the service fails. Local runtime assets add approximately 13 MB to static deployment; the uncompressed JS runtime is 5.8 MB and needs compressed HTTP in a hosted build. Geometry and textures are additional, dependent on camera and service. GPU and bandwidth budgets on ordinary mobile hardware are not yet established.

## Reproduce

`npm ci && npm run build` builds the review application. The automated app test deliberately blocks both municipal endpoints and checks honest failure, the analytical fallback, candidate list, layer controls, comparison, GeoJSON export, and narrow viewport. To run the separate optional live smoke on a browser that can reach the public ArcGIS host: `TEST_MUNICIPAL_MESH=1 npm run test:e2e -- municipal-live`. Its readiness check requires a visible tile with actual triangles and a texture; empty I3S index nodes do not count as success.

The user-reference workflow diagram inspired the linked calculation trace, not an AI-agent claim. Trace values are produced by the loaded snapshot and current plan. Mesh Edges exposes the triangulation of the same visual source. Shade Overlay drapes baseline and incremental shade cells from the separate model onto the municipal mesh; colors do not represent heat, measured shade, or actual tree growth.

## Canvas-first CAD layout

The 3D viewport owns the City workspace. The short top toolbar is for view switching and the Inspector button; a single status strip names the selected plan and estimates. The Inspector overlays the viewport without resizing it and is closed by default on desktop and mobile. It contains layers, candidate sites, current assumptions and a folded calculation trace. Escape and the close button restore focus to the Inspector control. Navigating away closes the overlay but does not reset the scenario. The interaction pattern is informed by the official [SketchUp for Web modeling interface](https://help.sketchup.com/en/sketchup-web/navigating-sketchup-web) and [Snaptrude workspace documentation](https://help.snaptrude.com/en/articles/17761284-the-snaptrude-interface-modes-panels-and-toolbars); no source code or product assets from either application are copied.

## Detail and lighting refinements

Fine Detail is the desktop default: target screen-space error 5 px, with no dynamic loss of detail in the distance, and render scale 1.22×. Balanced keeps the view usable on mobile and lower-powered machines at 13 px with regular distance-based detail reduction. Both render the municipal mesh, not interpolated architecture; the Cesium memory budget can still reduce fidelity. Loading is progressive and network-dependent. The original photographic texture already shows illumination, so the renderer now uses unlit material with a small gain and antialiasing rather than adding artificial darkness. This is display treatment only. The Skyline preset requests two additional municipal areas (Southbank and Hoddle) on demand; acquisition failures remain non-blocking. None of these controls changes the coordinate transform, forestry data, or shade calculation.

The pinned snapshot is checked against a committed SHA-256 before each build and against its runtime schema before analysis. Use `python3 scripts/fetch-data.py --check-only` to test the four spatial exports and their filtered counts without changing the packaged snapshot. Test results for exact retained data reconciliation, coordinate approximation, and the independent synthetic shadow oracle live in [expanded validation](VALIDATION_EXPANDED.md).
