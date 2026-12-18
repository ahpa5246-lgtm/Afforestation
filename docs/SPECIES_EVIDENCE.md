# Carlton species evidence and decision stress tests

The system searches for feasible sites and geometric canopy profiles; it does **not** infer which species can survive at an individual site. A profile’s nursery cost, irrigation, height and crown radius remain explicit scenario assumptions, separate from the linked botanical records.

## What was actually joined

The pilot uses the [City of Melbourne inventory](https://data.melbourne.vic.gov.au/explore/dataset/trees-with-species-and-dimensions-urban-forest/), snapshot dated in the repository. Match only the exact trimmed scientific name. Do not silently merge cultivars, synonyms or genus-level records. Counts below describe the clipped inventory, not absence in Carlton and not a site survival study. In particular, *Eucalyptus sideroxylon rosea* is not counted as an exact match for *Eucalyptus sideroxylon*.

| Profile example | Local exact-name records | Published adult height (selected source row, metres) |
| --- | ---: | --- |
| Drooping sheoak (*Allocasuarina verticillata*) | 0 | 4–10, RBGV_2023 / 0288 |
| Yellow gum (*Eucalyptus leucoxylon*) | 1 | maximum 25, RBGV_2023 / 2045 |
| Red ironbark (*Eucalyptus sideroxylon*) | 5 | maximum 35, ABRS_2023 / 07411 |

These are adult species descriptions, not averages or growth at Argyle Square. Notably, a “medium” test profile is not a statement that Yellow gum is safe beneath overhead wires. No rates of establishment irrigation, growth to shade, canopy widths, or local drought performance have been derived from this extract. For actual species selection obtain soil and drainage observations, rooting volume, utilities and clearances, nursery availability, quotes and establishment watering plans. The [Carlton precinct plan](https://participate.melbourne.vic.gov.au/carlton-urban-forest) uses plant categories rather than prescribing a tree for every point.

From the repository root, regenerate the extract using:

```sh
curl -fLsS 'https://raw.githubusercontent.com/globalbioticinteractions/austraits/3d2d8bdf4d5c1da12b23c8af7a2185dd51720158/austraits-7.0.0/traits.csv.gz' -o /tmp/austraits-7.csv.gz
python scripts/extract-species-evidence.py /tmp/austraits-7.csv.gz > /tmp/carlton-species-evidence.json
cmp /tmp/carlton-species-evidence.json data/carlton-species-evidence.json
```

Source: [AusTraits 7.0.0, compiled by Falster, Gallagher, Wenk, Sauquet and contributors](https://doi.org/10.5281/zenodo.15718081), CC BY 4.0 ([license](https://creativecommons.org/licenses/by/4.0/)); see [descriptor](https://doi.org/10.1038/s41597-021-01006-6). Extracted only identified adult height rows (RBGV_2023: Royal Botanic Gardens Victoria/Flora of Victoria; ABRS_2023: Australian Biological Resources Study). The GloBI mirror bytes are checksum-pinned by the script.

## Challenge the apparent gain

`node scripts/audit-species-pilot.mjs` compares uniform, greedy and HiGHS exact coverage on the *geometric study grid*, 21/01/2026 14:30 AEST. Both budgets and the candidate grid stay identical within each comparison. At AUD 8,000:

| L/week | Allowed profiles | Uniform → greedy → HiGHS (m²) | Greedy with 20% smaller crown radius (m²) |
| ---: | --- | --- | ---: |
| 0 | medium or mixed | 0 → 0 → 0 | not applicable |
| 350 | medium only | 168 → 204 → 204 | 108 |
| 350 | mixed | 168 → 208 → 208 | 124 |
| 900 | medium only | 460 → 460 → 460 | 260 |
| 900 | mixed | 460 → 500 → 500 | 296 |

Holding crown profile constant shows that the headline 900 L improvement cannot be credited to placement alone; it disappears when both layouts use the same profile. In the mobile/browser UI, stress tests use the **shown** layout, not the greedy layout in this offline table. A 20% test increase would take the 350 L mixed greedy plan from 335 to 402 L/week. Cost and water shocks are displayed separately and together, and crowns can be shrunk without claiming trees grow at any fixed rate. The shocks are deliberate probes, not bounds from field data. No probability, thermal change, pollution removal, or optimality outside the explicitly solved candidate problem is implied.

This check leaves the SOLWEIG and neural ranking model artifacts unchanged.

### Fixed positions and generated cases

Keeping the three mixed-plan locations at 350 L/week and replacing only the
profile gives 84 m² (all compact), 204 m² (all medium), and 280 m²
(all broad), against the 208 m² mixed plan. All-broad exceeds the water cap
(465 L/week), so it is not a viable improvement. These profiles are not calibrated
biological species comparisons.

- With [Hypothesis](https://hypothesis.readthedocs.io/en/latest/quickstart.html)
  6.151.9 installed in a test environment, run
  `PYTHONPATH=eco python eco/check_planting_properties.py`. It exercises 120
  budget/profile combinations and 35 zero-water cases against the real Python
  candidate generator and validator; no extra production dependency is needed.
- With [SALib](https://salib.readthedocs.io/en/latest/user_guide/basics.html)
  1.5.2 in a test environment, run `python scripts/audit-screen-sensitivity.py`.
  The deterministic Morris screen re-plans geometric shade 128 times. At the
  8,000 AUD / 350 L caps under the declared test ranges, estimated shade ranged
  108–208 m²; absolute Morris elementary effects were 72.75 m² (crown radius),
  41.25 m² (irrigation), and 0 m² (cost). These are model-screening results for
  this setup; cost can matter at tighter caps. No probabilistic wet/dry rates
  or botanical distributions are inferred.
- [Which Plant Where](https://www.whichplantwhere.com.au/subscribe) is an
  external climate-screening reference. Its postcode-level future-climate tooling
  requires a separate account. No data were scraped, imported or treated as
  evidence of suitability for a specific pit in Carlton.

### Map and inventory

Observe lists the whole 685-record pilot with names and diameter coverage;
161 records do not have a positive diameter. Current health is unknown for all
685 in the bundled data. The design map still applies the existing distinct
street-display screen; no inventory tree is moved or removed by choosing a
planting plan. Each live planning option exchanges the separate proposal layer.
Its three original procedural brush silhouettes and gold site markers are keyed
by the same names and coordinates as the schedule and the GeoJSON export. They
illustrate modeled envelopes and are not tree scans, field heights or arborist
approvals.
