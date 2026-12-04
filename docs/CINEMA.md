# Melbourne: visual modes versus trusted data

## Try the workflow

1. **Command deck**: Orbit, Map, Park and Skyline navigate the official captured city. **Inspector → City detail → Ultra** requests deeper levels of the existing source; it does not create new building geometry. Use Balanced if the GPU or connection is constrained.
2. **Inspector → Presentation**: Survey is neutral; Golden film adds warm color grading, highlight lift, soft aerial tint and vignette; Cyan blueprint converts source luminance to a technical palette. Mesh edges is a separate triangulation toggle. Grades are disabled while the measurement-colored shade overlay is visible, restoring the selected grade when that overlay is turned off.
3. **Canopy preview** displays translucent envelopes at the selected plan's proposed sites, using the model's assumed crown radius and height. These are not new satellite observations or predictions of mature tree geometry. **Flythrough** has three camera stops and is cancellable; reduced-motion users jump directly to Park.
4. **Scenario Engine → Run comparison → Prove best layout**: adjust date, time, budget and irrigation, then run HiGHS. The default modeled case gives 456 m² uniform, 572 m² quick and 596 m² verified. Choose the solver plan in Inspector, or export the locations as GeoJSON. The visual modes do not change these results.

Not implemented: real shadow rendering from time-varying lighting on the scanned city, building interiors, screen-space reflections, rain/wind/traffic simulation, physically based fog or volumetric lighting, or game-level street geometry. The warm grade is a screen-space treatment, not new solar or weather data.

## Source options evaluated

- [City of Melbourne photographed mesh, May 2020](https://discover.data.vic.gov.au/en_AU/dataset/city-of-melbourne-3d-textured-mesh-photomesh-2020): this is the verified CC BY 4.0 source used in the app. It includes downloadable OBJ regions as well as a stream; increased LOD cannot restore detail absent in the capture.
- [Digital Twin Victoria's 3D Melbourne](https://www.land.vic.gov.au/maps-and-spatial/digital-twin-victoria/dtv-platform): useful visual reference. [DTV data terms](https://www.land.vic.gov.au/maps-and-spatial/digital-twin-victoria/dtv-platform/data-and-terms) say to check rights per dataset. No equivalent open redistribution grant was verified for the licensed newer Melbourne mesh, so it is not copied.
- [Google Photorealistic 3D Tiles](https://developers.google.com/maps/documentation/tile/3d-tiles) is an API alternative, not an open asset repo. It is subject to [billing](https://developers.google.com/maps/documentation/tile/usage-and-billing) and [content policies](https://developers.google.com/maps/documentation/tile/policies), including storage and attribution. Do not scrape or bundle these tiles.

For a more radical change, use a licensed high-resolution source patch around Argyle Square, convert the municipal high-detail OBJ and its source textures to a measured, compressed glTF/WebGPU-ready asset, and replace only that neighborhood region in the wide viewer. Preserve MGA55/AHD alignment; record polygon boundaries, control points, texture budget, and seams. To jump beyond the original scan's limitations, a newer licensed survey or commissioned reconstruction is the real dependency. This release does not claim that localized rebuild is complete.

### Verified high-fidelity patch source

The official OBJ directory index identifies Argyle Square's center inside B4-28, close to its southern edge. A complete 560 m pilot touches nine publisher regions, so begin with the narrower hero-shot footprint rather than importing the full pilot. [Original B4-28 archive](https://gis-3dmodelcapture-2020.s3.ap-southeast-2.amazonaws.com/photomesh/OBJ/B4-28.zip): 271,177,170 bytes as served; the ZIP directory contains one monolithic OBJ (~532 MB uncompressed), one material file and 2,103 JPG textures, not individually selectable LOD surfaces. These were checked via byte-range metadata, not a browser asset import. Process it offline, choose a seam-safe boundary, decimate preserving buildings and UVs, re-atlas textures, then export bounded compressed GLBs with attributions and explicit registration to the survey grid.
