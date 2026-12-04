# Expanded validation run

The checks below verify dataset transformation and idealized geometry. They do **not** establish actual shade, soil/site suitability, species survival, irrigation demand or temperatures on the ground. See [the field protocol](VALIDATION.md) for those separate questions.

## Reproduce

From the checkout:

```sh
npm ci
node verification/audit_shadow_geometry.mjs
python3 verification/audit_geospatial.py
```

The geometry check runs offline with the committed model. The geospatial audit is read-only, uses the City of Melbourne public API, and compares against the committed snapshot. It exits nonzero on differing counts, record multisets or licensing metadata. A later live dataset edit may legitimately yield differences; don't silently overwrite the committed snapshot to make an audit green.

## Publisher-to-snapshot reconciliation

The test queries the complete selection rectangle for all four layers via one filtered JSON export per layer and compares multisets. The recorded run matched **2,448/2,448** features: 921 building footprints, 685 tree records, 723 canopy polygons, and 119 road corridors. There were zero unmatched features, and all four CC BY metadata labels matched. Across 68,239 source vertices/points (unique within each layer inside the pilot), the largest planar-coordinate discrepancy from WGS84 ENU was 0.3612 m; across the full features, it was 0.4551 m. Tree checks include ID, coordinate, scientific/common names and DBH. Building footprint checks include ordered geometry, corresponding rings/holes, ID, tier, positive extrusion height and base elevation. Canopy and road checks compare all exterior and interior ring vertices. Cyclic start and winding are normalized for equality, not vertex count or position. Geometry is compared after the pipeline's intended two-decimal local coordinate rounding; this verifies implementation and source consistency, **not centimetre surveying accuracy**. The official dated layers are not merged or recertified as contemporary observations.

[Full live run evidence](../verification/geospatial-evidence.json) includes matched and unmatched counts separately for each layer, the snapshot SHA-256, and City licence labels. At the pilot origin, a WGS84 Earth-centered-to-local tangent plane provides an independent baseline for the browser's approximate metres. The report records projection-only maximum error and RMSE inside and outside the target extent (whole intersecting features can extend past it). It neither estimates nor hides the positional uncertainty already present in the City records.

One exploratory run using unsorted offset pagination returned all nominal row counts but only 2,135/2,448 matching multiset entries, consistent with paging instability; the single filtered exports recovered all records. Prefer filtered exports over an unsorted offset-paged refresh.

Publisher links: [2020 building footprints](https://data.melbourne.vic.gov.au/explore/dataset/2020-building-footprints/), [tree inventory](https://data.melbourne.vic.gov.au/explore/dataset/trees-with-species-and-dimensions-urban-forest/), [2021 canopy](https://data.melbourne.vic.gov.au/explore/dataset/tree-canopies-2021-urban-forest/), [road corridors](https://data.melbourne.vic.gov.au/explore/dataset/road-corridors/). Independent reference: [ESA ECEF-to-ENU transformation](https://gssc.esa.int/navipedia/index.php/Transformations_between_ECEF_and_ENU_coordinates).

## Multi-direction building-shadow reference

An exact geometric oracle makes the convex hull of a convex prism's base corners and those corners translated horizontally to the shadow of the top. This works for convex vertical prisms on level ground; it does not call the implementation's polygon-membership, bounding-box, offset or edge-intersection code. The checks include three fixtures with one to three rotated prisms, some overlapping shadows, eight directions and five elevations (7° through 79°). Across 120 scenarios, 250,040 off-edge cell classifications (21,128 shaded, 228,912 unshaded) matched. A separate zero-elevation case returned no analytical grid.

[Geometry run evidence](../verification/shadow-evidence.json). This oracle does not cover city mesh shapes, terrain, nonconvex courtyard detail, refraction or real canopy behavior. It also does not estimate the aggregate area error from sampling on the production 2 m grid. The many cells are software assertions across shared fixtures, not independent scientific ground measurements.
