<div align="center">

<img src="docs/verdantiq-banner.svg" alt="VerdantIQ — urban forestry decision lab; 685 tree inventory records, 45 benchmark scenarios, 135 plan evaluations" width="100%">

<br>

[![Open VerdantIQ](https://img.shields.io/badge/OPEN-LIVE_WORKSPACE-245D48?style=for-the-badge)](https://verdantiq-carlton-film.amazingatlas8.chatgpt.site/?revision=19#twin)
[![Watch the film](https://img.shields.io/badge/WATCH-DEMO_FILM-C36B50?style=for-the-badge&logo=youtube&logoColor=white)](https://youtu.be/FcZlYLdXkA0)
[![Evidence](https://img.shields.io/badge/READ-VALIDATION-80623E?style=for-the-badge)](https://verdantiq-carlton-film.amazingatlas8.chatgpt.site/evidence.html)

**A decision-support platform for urban forestry, built around a real Melbourne district.**

[Live workspace](https://verdantiq-carlton-film.amazingatlas8.chatgpt.site/?revision=19#twin) · [2:58 project film](https://youtu.be/FcZlYLdXkA0) · [Evidence dossier](https://verdantiq-carlton-film.amazingatlas8.chatgpt.site/evidence.html) · [Technical source](https://github.com/ahpa5246-lgtm/Afforestation/tree/verdantiq-hosted-review)

</div>

## Melbourne tree atlas and seasonal trials

[Explore 82,064 municipal records](https://verdantiq-carlton-film.amazingatlas8.chatgpt.site/research/) · [Compare five layouts](https://verdantiq-carlton-film.amazingatlas8.chatgpt.site/research/#trial) · [Ten comparisons, methods and reproducibility](docs/RESEARCH.md)

Filter trees by precinct, setting, name or ID and export matching GeoJSON. Test fixed layouts under 35 resource combinations and 12 evaluation times each. The new experiment uses the main branch planner. The figures below describe the public film planner and its separate benchmark.

## Why VerdantIQ?

Planting more trees is not always the same as planting better. Cities have finite budgets, limited irrigation, existing infrastructure and different canopy needs. VerdantIQ turns these constraints into a transparent planning question: **where can the next tree provide the greatest modeled benefit without exceeding the available resources?**

The pilot covers Argyle Square, Carlton, Melbourne. It combines a geospatial city representation, an interactive scenario workspace and a repeatable numerical shade comparison. It is a research prototype for urban planners, not a substitute for an arborist, a field survey or an engineering approval.

## Explore the public release

| Workspace | What you can do |
| :--- | :--- |
| **City model** | Inspect mapped buildings, existing trees and canopy coverage, with a 3D view or 2D fallback. Grayscale surroundings are geographic context, not validated planting coverage. |
| **Planting planner** | Set planting funds and weekly irrigation, choose candidate crown profiles, and generate a resource-constrained layout. |
| **Compare** | Compare the existing landscape, a uniform reference and a shade-aware layout. Review modeled additional shade rather than an unsupported temperature reduction. |
| **Environmental scenarios** | Adjust temperature, relative humidity, wind and historic canopy-loss scenarios. Heat-index estimates and visual effects are explicitly scenario-based. |
| **Export & evidence** | Download candidate coordinates as GeoJSON and inspect reproducible benchmark results, assumptions and limitations. |

### A decision in three steps

1. Open the [live workspace](https://verdantiq-carlton-film.amazingatlas8.chatgpt.site/?revision=19#twin) (no account required).
2. Set the planting budget to **AUD 8,000** and weekly irrigation to **350 L**. Select nursery saplings and run the comparison at the default study time.
3. Inspect the proposed sites, compare shade and water use, and export the candidate locations. Try zero irrigation or AUD 2: the planner should return no planting, rather than invent a benefit.

## Evidence, not promises

For the fixed default scenario (21 January 2026, 14:30 AEST):

| Same caps: AUD 8,000 · 350 L/week | Added modeled shade |
| :--- | ---: |
| Uniform reference | 168 m² |
| Shade-aware mixed-profile plan | **208 m²** |

The shade-aware plan proposes **3 sites**, with estimated costs of **AUD 2,330** and **335 L/week**. This is about **24% more modeled shade** than the uniform reference under the same caps. The two layouts can use different actual quantities and crown profiles; this comparison is not a controlled measurement of cooling.

| Benchmark result | Scope |
| :--- | :--- |
| **135** plan evaluations | 45 predefined scenarios × 3 strategies |
| **27/27** infeasible cases | No planting returned |
| **18/18** funded mixed-profile comparisons | More modeled shade than uniform reference |
| **17/18** same-profile comparisons | More modeled shade; one tie |

Results are computational, not field measurements. The public [evidence dossier](https://verdantiq-carlton-film.amazingatlas8.chatgpt.site/evidence.html) provides the benchmark, downloadable results and its interpretation. The separate [technical validation ledger](https://github.com/ahpa5246-lgtm/Afforestation/blob/verdantiq-hosted-review/docs/FEATURE_VERIFICATION.md) describes research checks and unresolved questions.

## How it works

```mermaid
flowchart LR
  A["Municipal GIS<br/>trees · crowns · buildings · roads"] --> B["Candidate screening<br/>geometry · exclusions · spacing"]
  B --> C["Constrained planning<br/>budget · water · crown profiles"]
  D["Study conditions<br/>sun · time · scenario inputs"] --> C
  C --> E["Compare layouts<br/>modeled shade · cost · irrigation"]
  E --> F["Map + GeoJSON<br/>review before field action"]
  classDef data fill:#E8F0E1,stroke:#47735A,color:#173C34;
  classDef calc fill:#F4E3CC,stroke:#B38752,color:#584423;
  classDef output fill:#F5E1D8,stroke:#B66C53,color:#733D2C;
  class A,B,D data;
  class C,E calc;
  class F output;
```

The numerical shade engine projects simplified shadows using solar geometry and samples the union of shaded ground. A placement heuristic prioritizes newly shaded cells while respecting the modeled resource limits. Historical canopy, stylized geometry and assumed crown profiles remain distinct from surveyed biological measurements. The extended research branch also explores HiGHS optimization, SOLWEIG and neural screening; those are not all active services in the public static release.

## Data provenance

| City of Melbourne open dataset | Pinned records |
| :--- | ---: |
| [Tree inventory — species & dimensions](https://data.melbourne.vic.gov.au/explore/dataset/trees-with-species-and-dimensions-urban-forest/) | 685 |
| [Building footprints](https://data.melbourne.vic.gov.au/explore/dataset/2020-building-footprints/) | 921 |
| [Historical mapped canopy](https://data.melbourne.vic.gov.au/explore/dataset/tree-canopies-2021-urban-forest/) | 723 |
| [Road corridors](https://data.melbourne.vic.gov.au/explore/dataset/road-corridors/) | 119 |

**2,448 source records.** Building records may represent parts or tiers; they are not necessarily unique buildings. Inventory species labels do not constitute approved species recommendations. Data attribution: City of Melbourne Open Data Team (CC BY; see [methods and dataset metadata](docs/METHODS.md)). Subsetting, coordinate conversion and visualization are project modifications.

## Source & reproducibility

| Resource | Purpose |
| :--- | :--- |
| [Original prototype — main](.) | Small, runnable baseline: data ingestion, shade model, renderer and tests. |
| [Extended technical source](https://github.com/ahpa5246-lgtm/Afforestation/tree/verdantiq-hosted-review) | Integrated 3D workbench and experimental environmental analysis with research documentation. |
| [Public release walkthrough](docs/DEMO.md) | Repeat the current demonstration and distinguish evidence from assumptions. |
| [Methods](docs/METHODS.md) · [Validation](https://github.com/ahpa5246-lgtm/Afforestation/blob/verdantiq-hosted-review/docs/VALIDATION.md) | Read model equations, inputs, verification and limits. |

The public web release is a separate static Site build with the revision 18 planner and a separate research page, **not an exact checkout of either branch**. The legacy Render deployment was unavailable when tested on 22 December 2026; use the live workspace above instead.

To reproduce the main branch locally (Node.js 22.12+):

```bash
npm ci
npm run dev
npm test
npm run benchmark
npm run build
```

The browser test suite additionally requires Chromium (`npx playwright install chromium`, then `npm run test:e2e`). For the extended implementation and Python services, see its [setup documentation](https://github.com/ahpa5246-lgtm/Afforestation/blob/verdantiq-hosted-review/docs/HOSTED_REVIEW.md).

## Post-submission engineering audit — 30 December 2026

These improvements were made **after the UrbanForge and other closed submissions**. They are separately versioned; the earlier film and planner are preserved alongside the atlas.

| Review | Independent check | Result |
| --- | --- | --- |
| [Building-shadow geometry](https://github.com/ahpa5246-lgtm/Afforestation/blob/e7e5f9197c8fece8e402d69d06cd2147d691a070/docs/SHADOW_VALIDATION.md) | 48 Carlton scenarios, 42,344 GEOS reference classifications | 60 falsely shaded cells before correction; none afterward |
| [Thermal planner and field-fixture replay](https://github.com/ahpa5246-lgtm/Afforestation/blob/18a254981ff40b081b63bcfb6769cbcd10149292/docs/THERMAL_DECISION_AUDIT.md) | All 22 feasible single-tree layouts under AUD 750 / 110 L per week; SOLWEIG replay of 43 measured Tmrt observations in Gothenburg | 37.5% improvement in the declared dimensionless objective over the earlier sampled search; field-fixture Tmrt RMSE 3.51–5.05°C |

[Reproducible baseline branch](https://github.com/ahpa5246-lgtm/Afforestation/tree/review/carlton-independent-shadow-validation) · [Extended research branch](https://github.com/ahpa5246-lgtm/Afforestation/tree/review/carlton-thermal-validation) · [Baseline CI and browser verification](https://github.com/ahpa5246-lgtm/Afforestation/actions/runs/52806723548)

The first audit validates modeled geometry, and the second reproduces the model library's published field fixture, not measured impacts of planting trees in Carlton. The post-submission thermal service runs from the extended research branch, **not** the existing public static release. The audit reports include reproducible scripts, explicit assumptions, adverse outcomes, and remaining field-validation requirements.

## Research boundaries & next steps

- Field-verify candidate sites against underground utilities, access, soil, ownership and planting permissions.
- Calibrate species-specific survival, establishment stage, growth, water needs and nursery prices with local measurements.
- Evaluate realistic microclimate and pollutant effects against observations; the public planner does not validate air-pollution removal, wildfire prediction, measured cooling or direct seeding outcomes.
- Extend the pilot only where comparable, properly licensed city data is available.

## Credits

Developed by **Mina Hussein Salman**, Mechatronics Engineering student, Iraq. GenHacks 2026 Healthcare & Environmental track submission preparation. Built with JavaScript, Three.js, SunCalc, Vite and geospatial data; Leaflet powers the public map context. Extended research uses Python and HiGHS. AI-assisted development, generated illustrations, cinematic media and synthetic narration are disclosed. Data licenses are separate from source code licensing; no municipal endorsement is claimed.

<div align="center">

**Good urban decisions begin with evidence.**

</div>
