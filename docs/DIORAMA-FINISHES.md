# Carlton diorama finishes

This is an illustrative visual layer. Footprints, surveyed street surfaces, tree
inventory, placement constraints and heat/shade solver inputs are not changed.

Reference: [Bruno Simon Folio 2025](https://github.com/brunosimon/folio-2025)
(commit `70764a94756cc4de564e493c8ba46c4b5fe03ed1`). Its Blender export workflow
separates the palette from the exported geometry, and its runtime material
combines directional and cast shadows with tint and terrain bounce.
Carlton uses the principle, not the original assets or shader: eight original
seeded color and relief swatches, broad painterly variations and a local
color wash near each building base. Architectural walls use metre-scale UVs;
linear relief and sRGB color are handled separately. Existing resolved façade
and roof geometry remains in place; street furniture and vegetation stay georeferenced.
No new art assets, libraries, or WebGPU requirement.
