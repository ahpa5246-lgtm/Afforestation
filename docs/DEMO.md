# Public release walkthrough

Start with the [live VerdantIQ workspace](https://verdantiq-carlton-film.amazingatlas8.chatgpt.site/?revision=18#twin). No sign-in is needed. Watch the [final 2:58 demonstration](https://youtu.be/FcZlYLdXkA0).

1. Inspect Carlton's mapped tree inventory and city context. If WebGL is unavailable, use the 2D fallback.
2. Open Plan, select nursery saplings, use AUD 8,000 and 350 L/week, and run the comparison at the default study time (21 January 2026, 14:30 fixed AEST).
3. Observe three suggested sites with AUD 2,330 estimated planting cost, 335 L/week modeled irrigation and 208 m² modeled added shade, compared with 168 m² in the uniform reference. The caps are identical; actual resource usage and profile mixes can differ.
4. Try AUD 2 or zero irrigation. No new planting should be proposed.
5. Explore controlled weather and canopy loss, then export GeoJSON. Weather controls are scenarios; they do not forecast pollution, wildfires or actual temperature reductions.
6. Inspect the [evidence dossier](https://verdantiq-carlton-film.amazingatlas8.chatgpt.site/evidence.html) for downloadable benchmark results, assumptions and scope.

The public release is a separate Site build, revision 18. It does not expose all backend research services. For technical implementation, setup and model results, consult the [extended source](https://github.com/ahpa5246-lgtm/Afforestation/tree/verdantiq-hosted-review). The [original prototype walkthrough](https://github.com/ahpa5246-lgtm/Afforestation/blob/b10084d3684cf9ac70827921d459f43a558dbcd2/docs/DEMO.md) remains available in version history; its older scenario numbers do not describe the public release.

[Methods and data sources](METHODS.md) · [Technical validation](https://github.com/ahpa5246-lgtm/Afforestation/blob/verdantiq-hosted-review/docs/VALIDATION.md)
