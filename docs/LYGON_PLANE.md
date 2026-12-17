# Lygon London plane specimen

Foreground tree **1023114** is recorded as *Platanus × acerifolia* (London plane, DBH 27 cm) in VerdantIQ’s pinned City of Melbourne tree inventory. Its rendered root stays at the recorded local point (55.89, 0.59 m). The new silhouette is an artistic reconstruction for its species, **not** a scanned tree or a measured crown. Neither the planner nor the photographic mesh uses it.

The trial uses [EZ-Tree](https://github.com/dgreenheck/ez-tree/tree/dcf309bd86bd521083d9c70f01f2de45fdc7c457), MIT, for the tapering trunk, recursive forks and terminal leaf positions. VerdantIQ generates and shades palmately lobed leaves at those positions without spherical filler meshes, third-party photo textures or an ML service. Legacy geometry remains the neutral-material fallback. The same inventory mask applies to both, so the two versions never appear together.

The vendor bundle is reproducible: export only `Tree` from `src/lib/tree.js` at the pinned commit and bundle with esbuild ESM / target ES2022 / external `three`. The licence is preserved in `src/vendor/EZ-TREE-LICENSE.txt` and the built distribution. Pinned internal skeleton access is covered by the specimen regression.

`e2e/lygon-plane.spec.js` opens the regular city viewer, captures the Lygon camera, then checks front/side/back views of the same specimen, including bare branches. Study poses are opt-in through `?tree-study=1`; the normal site adds no new controls.
