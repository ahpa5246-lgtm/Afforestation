# GenHacks walkthrough · under 3 minutes

Open the [public scenario workbench](https://verdantiq-carlton-review.onrender.com/#plans) before recording. If the host is suspended rather than waking, use the local option below. No account is needed.

## If the public host is suspended

The shade workbench can run locally without the hosted Python service. Use Node.js 22.12+ and run from the repository root:

```sh
npm ci
npm run build
npm run preview
```

Open the local URL printed by Vite, with `/#plans` for the decision demo. For the city view use `/#twin` and choose the shade or architecture view rather than Photomesh if the external tiles are unavailable. Record the same two water scenarios below; test the GeoJSON export before recording. Do not claim that hosted Python analysis, observations, or remote imagery work in this fallback.

Devpost's listed requirements are the project page, public code link, and a demo video of up to three minutes (plus track and team information). A public app URL is not listed as required. Link the repository and make the YouTube/Vimeo video embeddable. Do not present the suspended host as a working live demo.

1. **0:00–0:20 · Frame the decision.** Show Argyle Square in [the Carlton model](https://verdantiq-carlton-review.onrender.com/#twin). Where can we add shade without overspending or using more water than we have?
2. **0:20–1:10 · Compare under the same limits.** Use **2026-01-21, 14:30 fixed AEST**, **AUD 8,000**, **900 L/week**. Uniform: **8 trees, 460 m²** of added modeled shade. Shade-aware: **7 trees, 500 m²**, AUD 5,950 and 860 L/week. The latter can choose different crown sizes; the medium-only comparison is **460 m² vs 460 m²**. HiGHS confirms 500 m² as the optimum within this model and candidate set, not on the real site.
3. **1:10–1:55 · Keep the budget, lower water to 350 L/week.** Select **Run comparison**. The shade-aware plan uses **3 trees, 335 L/week, AUD 2,330, and 208 m²** of added modeled shade. On the map, compare the layouts or click a candidate and export the GeoJSON. Zero irrigation returns no new trees.
4. **1:55–2:30 · Show the evidence and limits.** The city uses Melbourne municipal data and separately shows modeled results. Shade area is not air cooling, improved air quality or planting permission. Cost and water are scenario assumptions; weather and canopy growth are not forecast by this comparison.

[Competition submission requirements](https://genhacks-open.devpost.com/) · [Model and data sources](METHODS.md) · [Validation and scope](VALIDATION.md)
