# Integrate research validation into the website

The evidence panel is available through the regular **Evidence** navigation, and **Research evidence** links from both the thermal and solar-shade planners. This branch adds the interface only to the separate research version, not the frozen competition website.

The generated HTML renders four concise evidence cards and source links without fetching or duplicating raw data on page load:

1. Independent GEOS building-shadow reference: 60 old mismatches, corrected to zero across 42,344 sample points in 48 scenarios.
2. Weather sensitivity: 184 SOLWEIG simulations with modelled threshold areas and mean UTCI changes. The city archive input has unverified logger units, calibration, height/location and license metadata; outcomes remain modeled, not measured cooling.
3. TreePlanter-inspired search on a common Carlton geometry and fixed profiles: each approach achieved the same modelled mean radiant temperature relief; the panel records the different query counts. The original published TreePlanter benchmark was not reproduced.
4. Upstream field-fixture replay: 43 matched hourly Tmrt observations from Gothenburg, Sweden. Daily model errors are displayed rather than implying exact model accuracy or Carlton field validation.

The prior threshold-evidence decision policy remains unchanged; links explain how the model rank, tiny mean changes, baseline/no-exposure cases, cost and irrigation assumptions are handled.

The source is generated from the committed research JSON files and a small geometry summary with the exact source commit and Git blob hash. Regenerate the HTML with:

```sh
node scripts/render-research-evidence.mjs --write
node scripts/render-research-evidence.mjs
npm test
npm run build
```

The new regression tests ensure the displayed panel exactly matches the generated output and is linked from both planning interfaces. At local verification, all 94 Node tests and production build passed; a loopback HTTP request via the real `eco/serve.py` handler returned the built page and all four evidence sections, with thermal capability still present. Browser tests exercise both navigation paths and phone-width content. Existing GitHub Actions can run them with Chromium; local Chromium was unavailable (missing executable in this environment). Check the exact branch's CI run for the browser outcome. No deployment was made.
