# VerdantIQ — Melbourne Operations
**Where should shade grow?** A 3D urban forestry field lab for Argyle Square in Carlton, Melbourne.

**[Try the live workbench](https://verdantiq-carlton-review.onrender.com/#plans)** · [Explore Carlton in 3D](https://verdantiq-carlton-review.onrender.com/#twin) · [GenHacks demo guide](docs/DEMO.md) · [Validation](docs/VALIDATION.md)

No account needed. The free host may take a moment to wake.

VerdantIQ explores one question: with the same planting and irrigation caps, can choosing trees by their added shade beat spacing them uniformly? Explore the district, change the daylight and resource assumptions, and export a georeferenced proposal. No API keys are needed.

| Default study · 21 Jan 2026 · 14:30 AEST | Added modeled shade | Trees | Est. cost | Assumed water |
| --- | ---: | ---: | ---: | ---: |
| Existing city | 0 m² added | 0 | A$0 | 0 L/wk |
| Uniform placement | 460 m² | 8 | A$6,000 | 880 L/wk |
| Greedy shade plan | 500 m² | 7 | A$5,950 | 860 L/wk |

With the budget unchanged and irrigation reduced to **350 L/week**, the shade-aware plan recommends **3 trees**, uses **335 L/week**, and adds **208 m²** of modeled shade. At 900 L/week, both methods add **460 m²** when restricted to medium crowns; the mixed-profile result does not isolate the effect of placement.

These are **scenario results**, not field measurements, cooling forecasts, or procurement quotes. The area comes from a 2 m sampling grid. The heuristic is not a proof of global optimality. See [Methods, assumptions, and data provenance](docs/METHODS.md).

The City workspace opens in a walkable architectural model. Switch to Photomesh to stream the City of Melbourne’s 2020 photogrammetry, including photographed building and terrain textures. See the [photomesh sources, dependencies, and release limits](docs/PHOTOMESH.md). The Shade analysis mode is a separate numerical representation, not an estimation from the imagery.

## Run it
Requires Node 22.12+ and a browser with WebGL 2 for the 3D view. The numerical calculator also works without WebGL.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. To run the 3D and shade workbench on a static host, run `npm run build` and serve `dist/`. Thermal planning and observations need the Python service described in [Hosted review](docs/HOSTED_REVIEW.md). The pinned municipal snapshot is unpacked automatically.

## Explore

In the Scenario Engine, **Prove best layout** runs the open-source HiGHS solver on the same modeled candidate grid and resource caps. See [solver scope and open data choices](docs/OPEN_SOURCES.md).


The review version has four linked views: **Briefing**, **City workspace**, **Solar shade comparison**, and **Evidence**. The [UI review](docs/UI-REVIEW.md) documents references and license decisions. The [validation report](docs/VALIDATION.md) separates verified calculations from field work still required.

1. Explore the City model in Orbit, Map, Park, Street, or Lygon. Use Photomesh for archived aerial textures, or Analysis grid to inspect the model. The dashed rectangle bounds the study plot.
2. Set the date, time, budget, and weekly irrigation cap. Generate a planting plan.
3. Compare Existing, Uniform baseline, and Greedy. Blue marks baseline shade; lime marks new shade.
4. Download a GeoJSON of the selected placements and run parameters. Data & methods lists the source datasets.

## Verify the numbers

```sh
npm test
npm run benchmark
npm run build
npx playwright install chromium
npm run test:e2e
```

The benchmark sweeps 24 fixed configurations across four dates, three hours, and two resource tiers. It is an in-model comparison, not validation against real canopy shade. The browser suite checks the visible canvas, both strategies, switching cameras, the four source records, zero-budget behavior, mobile layout, and GeoJSON.

## Repository
- `src/model.js`: solar geometry, polygon masks, eligibility rules, two plan strategies.
- `src/scene.js`: Three.js renderer, geometry, cameras and visual overlays.
- `data/`: bounded City of Melbourne snapshot, credited separately from code.
- `scripts/`: reproducible data ingestion and comparison benchmark.
- `docs/`: methods and hackathon demo outline.

**GenHacks disclosure:** Built for the 2026 GenHacks Healthcare & Environmental track with AI assistance. Uses CesiumJS, Three.js, SunCalc, Vite, Playwright (test tooling), and City of Melbourne Open Data. See the [official rules](https://genhacks-open.devpost.com/rules). No organizers, municipal staff or data publishers endorse this project.

For static deployment and the post-publish smoke test, see the [release checklist](docs/RELEASE.md).

### Environmental pilot

Open **Analyze → Plan planting** to compare constrained plantings with SOLWEIG, and **Observed conditions** to check independent station data. The Python review service is required for these controls; the original shade workbench still works on static hosting. See [setup, data licenses and limits](docs/ENVIRONMENTAL_PILOT.md).

The [resilience planner](docs/RESILIENCE_PLANNER.md) also compares plans across two controlled weather presets, checks a small learned shortlist with the physics model, and exports the decision to GeoJSON.

The [canopy loss studio](docs/CANOPY_STUDIO.md) adds the scene tool rail, optional holographic city rendering, and controlled exposure comparisons under loss of historic canopy.

For the current navigation, map reset, and static-mode behavior, see the [workspace audit](docs/WORKSPACE_AUDIT.md).

A visible analysis can be shared as a [decision report](docs/DECISION_REPORTS.md) with comparable maps, printable results, caveats and an optional candidate-site CSV.

The [feature-verification ledger](docs/FEATURE_VERIFICATION.md) records actual test paths and what they do not establish, including a new neural-vs-linear screening holdout.

The [neural planting sketch](docs/NEURAL_HEAT_SKETCH.md) provides an explicitly labeled interactive preview for a manual layout, with a separate same-layout SOLWEIG check.

Read [Carlton species evidence and sensitivity checks](docs/SPECIES_EVIDENCE.md) for the experimental branch’s tree traits, coverage and reproducible audits.

The [Carlton field verification log](docs/FIELD_VALIDATION.md) explains tree inventory search, proposal-site and soil evidence, compound-weather controls, and sensitivity comparisons. A compound scenario that finishes after you leave its panel stays available there until you choose to show it; it does not replace the map you are working with.
