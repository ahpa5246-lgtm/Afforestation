# VerdantIQ 🌿

**GenHacks demo (public, no sign-in):** [Explore the Carlton workspace](https://verdantiq-carlton-film.amazingatlas8.chatgpt.site/?revision=18#twin) · [Evidence, reproducible benchmark and data](https://verdantiq-carlton-film.amazingatlas8.chatgpt.site/evidence.html).

**Original workbench source and research documentation:** [Source + setup](https://github.com/ahpa5246-lgtm/Afforestation/tree/verdantiq-hosted-review) · [Historical demo guide](https://github.com/ahpa5246-lgtm/Afforestation/blob/verdantiq-hosted-review/docs/DEMO.md) · [Validation](https://github.com/ahpa5246-lgtm/Afforestation/blob/verdantiq-hosted-review/docs/VALIDATION.md). The public browser release is a separate Site build (revision 18), not an exact checkout of this GitHub branch. The legacy Render endpoint was suspended when checked on 22 December 2026.

**Try the current release:** choose Plan, set AUD 8,000 and 350 L/week, select nursery saplings, and run the shade comparison. At the default study time (21 January 2026, 14:30 AEST), the mixed-profile plan returns three proposed sites, an estimated AUD 2,330 and 335 L/week, and 208 m² of modeled additional shade (168 m² in the uniform reference). Both methods use the same caps, but actual estimated resource use differs. These are modeled results, not measured cooling or field-approved planting. Full thermal analysis and live observations require the separate analysis service; direct seeding and pollutant removal are not validated by the public planner.

VerdantIQ compares planting layouts for Argyle Square, Carlton, under a planting budget and a weekly irrigation cap. The live demo needs no login. Results are modeled; they do not establish field cooling or planting approval.

---

## Original prototype (archived)

This default branch preserves the earlier prototype. Its historical figures below do **not** describe the live demo.
**Where should shade grow?** A 3D urban forestry field lab for Argyle Square in Carlton, Melbourne.

VerdantIQ explores one question: with the same planting and irrigation caps, can choosing trees by their added shade beat spacing them uniformly? Explore the district, change the daylight and resource assumptions, and export a georeferenced proposal. No API keys are needed.

| Default study · 21 Jan 2026 · 14:30 AEST | Added modeled shade | Trees | Est. cost | Assumed water |
| --- | ---: | ---: | ---: | ---: |
| Existing city | 0 m² added | 0 | A$0 | 0 L/wk |
| Uniform placement | 456 m² | 8 | A$6,000 | 880 L/wk |
| Greedy shade plan | 572 m² | 6 | A$5,900 | 840 L/wk |

These are **scenario results**, not field measurements, cooling forecasts, or procurement quotes. The area comes from a 2 m sampling grid. The heuristic is not a proof of global optimality. See [Methods, assumptions, and data provenance](docs/METHODS.md).

![VerdantIQ desktop preview of the Carlton study](docs/preview.jpg)

## Run it
Requires Node 22.12+ and a browser with WebGL 2 for the 3D view. The numerical calculator also works without WebGL.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. To build for any static host, run `npm run build` and serve `dist/`; no backend is required. The pinned municipal snapshot is unpacked automatically.

## Explore
1. Orbit Carlton or switch to a top-down map or a close park view. The dashed rectangle bounds the study plot.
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

**GenHacks disclosure:** Built for the 2026 GenHacks Healthcare & Environmental track with AI assistance. Uses Three.js, SunCalc, Vite, Playwright (test tooling), and City of Melbourne Open Data. See the [official rules](https://genhacks-open.devpost.com/rules). No organizers, municipal staff or data publishers endorse this project.
