# Open-source component and Melbourne data choices

## Integrated: HiGHS exact optimization, using the existing municipal inputs

[HiGHS](https://github.com/ERGO-Code/HiGHS) and the [highs-js adapter](https://github.com/lovasoa/highs-js) are MIT-licensed. VerdantIQ uses the pinned `highs@1.16.0` WebAssembly dependency directly rather than translating a heuristic or copying a whole application. The solver runs off the UI thread; the runtime is downloaded only when the user chooses **Prove best layout**.

The LP encoding selects one binary variable for each site/profile, rejects spacing conflicts and enforces AUD and weekly water constraints. An additional binary variable controls each unique coverage-membership group; its objective weight is the number of eligible unshaded grid cells it represents. Overlap counts once. The app reports proof only when HiGHS returns Optimal with zero configured absolute and relative MIP gaps, the objective matches the independently recomputed union, and the candidate picks still meet both caps and separation. This is an optimization proof to the solver's numerical tolerances, **not** a claim of field performance. Timeouts and unverifiable output retain the quick solution. Any input edit must be rerun before proof; running a new scenario invalidates and removes the previous verified option.

Default case, Jan 21 at 14:30 AEST, AUD 8,000 and 900 L/week: uniform 456 m², quick plan 572 m², verified modeled optimum 596 m². The objective maximizes new shade, not minimum spending among equally good plans. Available actions: compare, inspect in 3D, and export the verified placements with model scope attached.

## Published data and other components

- [City of Melbourne 2020 photomesh (CC BY 4.0)](https://discover.data.vic.gov.au/en_AU/dataset/city-of-melbourne-3d-textured-mesh-photomesh-2020): already used as the 3D background, not as a current weather observation.
- [Carlton source layers and independent audit](VALIDATION_EXPANDED.md): municipal building footprints, vegetation, roads and tree inventory already loaded and reconciled for the pilot.
- [Victoria Urban Heat Islands and Urban Vegetation 2018 (CC BY 4.0)](https://discover.data.vic.gov.au/en_AU/dataset/metropolitan-melbourne-urban-heat-islands-and-urban-vegetation-2018): promising separate historical context, not a current temperature layer. This release does not package it.
- [Argyle Square microclimate readings](https://data.melbourne.vic.gov.au/explore/dataset/meshed-sensor-type-2/): publicly accessible on-site air temperature and humidity observations. The queried portal metadata did not assert a redistribution license, so those records were not copied into this repository.
- [UMEP SOLWEIG (GPL-3.0)](https://github.com/UMEP-dev/solweig): useful candidate for a separate radiative/thermal-comfort modeling workflow. Not integrated or represented by the shade estimate; it requires appropriate meteorological and geospatial inputs.

Unit validation includes 20 affordable combinations of a tiny model checked by exhaustive subset enumeration, unverified solver statuses, inconsistent objective handling, and the real default Carlton case. The browser test exercises the actual WASM worker, verifies the result, exports its scope and changes the scenario to test invalidation.
