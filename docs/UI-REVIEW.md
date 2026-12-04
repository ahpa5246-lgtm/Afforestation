# Carlton Field Atlas: UI review

The review follows the owner's [Senior-level website development framework](https://github.com/ahpa5246-lgtm/Senior-level-website-development-skills): compare real flows, split destinations by user task, exercise the compiled app, distinguish actual captures from illustration, and preserve explicit release limits. No hosting or account changes were made.

## References reviewed 2026-12-04

| Reference | Pattern used | Boundary |
| --- | --- | --- |
| [ArcGIS Urban](https://www.esri.com/en-us/arcgis/products/arcgis-urban/features/3d-scenario-modeling) and its [scenario editor](https://doc.esri.com/en/arcgis-urban/latest/help/help-scenarios.html) | Give the 3D scene most of the canvas; separate layer visibility, active scenario, and scenario creation; separate model data and style. | No proprietary assets, UI source, branding, GIS editor, or entitlement copied. |
| [i-Tree Design](https://design.itreetools.org/map2_index.cfm) | Convert a site-based tree question into a map, a scenario, then a comparable estimate; state output limitations. | No species-benefit equations or geographic calibration copied. |
| [Unreal Engine Electric Dreams](https://www.unrealengine.com/electric-dreams-environment) | Use lighting depth and foreground vegetation to set the scene in a separately labeled editorial image. | No Unreal, Quixel, or game assets integrated; game-engine fidelity is not claimed. |
| [Tabler layout documentation](https://docs.tabler.io/ui/getting-started) and [Tabler Icons](https://github.com/tabler/tabler-icons/tree/v3.34.1/icons/outline) | Adopt the workspace navigator, inspector, compact result table and vetted icon set. SVGs are vendored from the pinned v3.34.1 MIT release; see `src/vendor/TABLER-LICENSE.txt`. | No Bootstrap dependency, premium templates, third-party screenshots, or remote CDN needed. |

The previous layout mixed onboarding, 3D navigation, inputs, results and methodology. The alternative considered was a map-first console with large sliding overlays. The selected field-atlas layout separates orientation, district inspection, scenario calculation and evidence. Each route is linkable and participates in browser history. The overview loads no Three.js; the twin imports the renderer on demand. Site fonts are system fonts, not redistributed assets. The English interface is appropriate for the competition build; no Arabic-localization claim is made.

## Asset ledger

- `public/art/carlton-concept.webp`: original AI-generated editorial illustration, not a site photograph, analytical layer, or screenshot.
- Live screenshot formats: browser-produced evidence, no composited or painted result values.
- Scene visual geometry uses the municipal snapshot. Facade markings, lighting and tree meshes are stylized and must not be used as site measurements.

## Review scope
Desktop Chromium/SwiftShader plus 320 CSS-pixel reflow and keyboard activation; no claim of accessibility certification or real mobile GPU benchmarking. Main flows: open all destinations, inspect 3D, change camera, verify visible layer pixel change, switch plan, compare and download coordinates, handle zero budget and failure to load the snapshot. See Playwright suite. Neither a public deployment nor submission to GenHacks was made.
