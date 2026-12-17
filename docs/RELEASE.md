# VerdantIQ release checklist

## Scope
Release as a Carlton planning **beta**, not a city-wide planning or cooling service. Measured inputs and modeled predictions are identified separately. The map overlays and GeoJSON do not authorize planting, establish underground clearances or certify a temperature change. No field validation of the modeled shade is claimed.

## Build and serve
- Use Node 22.12+ and the committed npm lockfile.
- `npm ci && npm test && npm run build` builds the static shade workbench. The public Render deployment uses [Dockerfile.preview](../Dockerfile.preview) for thermal and observation features. No database is needed.
- For a local smoke: `npx playwright install --with-deps chromium` then `npm run test:e2e`.
- On [Render Static Sites](https://render.com/docs/static-sites), select the explicitly approved branch; build `npm ci && npm run build`; publish `dist`. No SPA path rewrite is needed because navigation uses hashes. Keep deploys manual until the owner approves a rollout process.
- Serve JavaScript modules and WebAssembly with their normal MIME types, keep versioned generated assets together, and preserve the relative folder structure. The build includes dependency notices at `licenses/`. The City of Melbourne source links are in the interface.
- After approval and publishing, repeat the smoke on the actual HTTPS URL, not only localhost: open City model and Street, enter Scenario Engine, prove 500 m² and download the exact GeoJSON, then try Photomesh. Check one phone from the intended audience, and report failures before announcing the release. A loss of municipal tiles must not stop the default city view or export.

## What the tests exercise
- City data, measured-tier geometry with illustrative roofs/façades, navigation, built-model camera changes, candidate focus, independent shade layers, mobile width, and evidence ledger.
- Baseline 460 m², quick 500 m² and exact 500 m² of modeled incremental shade for the default case. The same date, fixed AEST time, costs, irrigation and coordinate payloads are checked in exported GeoJSON. The exact proof belongs to the applied scenario, not to edited but unapplied constraints.
- Zero budget, zero irrigation, no daylight, missing 3D building data, blocked solver download and unavailable photo tiles. The built-model view and numerical workbench do not need the live tile feed.
- Local automated checks use Chromium. Physical siting, site approval and performance on every mobile device are not certified. Direct Photomesh depends on the City of Melbourne/ArcGIS endpoint and should be checked from the public URL when authorized.

## Approval and rollback
Publishing or merging is a separate action. Before approval, retain the review branch and do not give users a production URL. If a production smoke fails, roll back to the last approved working deployment and record the failing check.

## Historical checks on 2026-12-04 (archived candidate mask)
- 22 Node tests passed. Eight automated local Chromium paths passed (seven in the normal run and one additional no-WebGL path run separately). The optional live-network spec is skipped by default.
- The independent geometry oracle reported 0 mismatches across 250,040 off-boundary points in 120 synthetic cases; this is a numerical verification, not field validation.
- The additional external-source and subpath smoke rendered 21 textured municipal tiles (74 successful upstream requests via the verification environment’s HTTP relay). It exercised mesh edges, site-pin controls, crown preview, detail presets, presentation grading, shade overlay, the reduced-motion flythrough fallback, the Skyline camera and the 596 m² solver under a static project subpath. The future production URL and direct tile access from public networks were not tested.
