# GenHacks walkthrough · under 3 minutes

Open the [public scenario workbench](https://verdantiq-carlton-review.onrender.com/#plans) before recording. The free host may need time to wake. No account is needed.

1. **0:00–0:20 · Frame the decision.** Show Argyle Square in [the Carlton model](https://verdantiq-carlton-review.onrender.com/#twin). Where can we add shade without overspending or using more water than we have?
2. **0:20–1:10 · Compare under the same limits.** Use **2026-01-21, 14:30 fixed AEST**, **AUD 8,000**, **900 L/week**. Uniform: **8 trees, 460 m²** of added modeled shade. Shade-aware: **7 trees, 500 m²**, AUD 5,950 and 860 L/week. The latter can choose different crown sizes; the medium-only comparison is **460 m² vs 460 m²**. HiGHS confirms 500 m² as the optimum within this model and candidate set, not on the real site.
3. **1:10–1:55 · Keep the budget, lower water to 350 L/week.** Select **Run comparison**. The shade-aware plan uses **3 trees, 335 L/week, AUD 2,330, and 208 m²** of added modeled shade. On the map, compare the layouts or click a candidate and export the GeoJSON. Zero irrigation returns no new trees.
4. **1:55–2:30 · Show the evidence and limits.** The city uses Melbourne municipal data and separately shows modeled results. Shade area is not air cooling, improved air quality or planting permission. Cost and water are scenario assumptions; weather and canopy growth are not forecast by this comparison.

[Competition submission requirements](https://genhacks-open.devpost.com/) · [Model and data sources](METHODS.md) · [Validation and scope](VALIDATION.md)
