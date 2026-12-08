# Carlton planting brief

Start from **Plan planting** in the City workspace. Choose a problem before setting the planting cost in AUD and weekly establishment irrigation in litres. The proposed sites come from the hardscape-screened candidate grid; the environmental engine and SOLWEIG cases are unchanged. Reporting labels species and planting stock as **candidates**, not a procurement order.

| Priority | Evidence | What the tool actually does |
| --- | --- | --- |
| Summer heat | Bureau of Meteorology Olympic Park January 2026 record; a station peak is not a Carlton street measurement | Compare candidate layouts in two controlled thermal presets. Report residual heat stress. |
| Dry sites & low rainfall | Same station's January and November rainfall relative to their monthly references; not a soil measurement or a drought diagnosis | Only test the compact, dry-site candidate and prioritise modeled heat relief per the low-water decision rule (retain at least 80% of best tested relief). |
| Limited irrigation | The amount the user enters is the cap. Rainfall is not credited to the cap. | Keep the lower-water tested layout that retains enough modeled relief. |
| Air pollution | Municipal PM₂.₅ with its timestamp and quality state, plus the EPA reference. The municipal feed does not document the unit/averaging period. | Evidence only. Do not infer current severity, gas removal or a planting recommendation for pollution alone. |
| Expand canopy | Carlton Urban Forest Precinct Plan | Compare net canopy for layouts passing the thermal check. |

Compact/medium/broad crowns are screening proxies. Drooping sheoak and Yellow gum use Hume's Indigenous Plant List; Red ironbark uses Boroondara's maximum crown width and qualitative climate-resilience listing. These are not City of Melbourne endorsements for specific sites. Survey soils, drainage, live constraints, ownership, utilities and mature crown clearance. No establishment success, growth timetable, or species-specific water demand is modeled. The nursery-sapling scenario uses existing profile-based water and cost assumptions, not quotes. Direct seed remains unavailable until local survival, time to canopy and full establishment costs can be supported. See the UI for exact source links and station period. The monthly record is pinned and labelled as such, not auto-updated.

## Physical siting screen

The original study lattice had 27 candidates after screening buildings, roads, existing tree proximity and historic canopy. A cross-check against Melbourne’s mapped footpaths and road-surface classes found 15 centres on footways or kerbs, and one further centre within a metre of hardscape. The 11 remaining model candidates are shared by solar comparison, exact shade optimisation, thermal planning and the editable sketch. This is a conservative screening margin in model coordinates, not a verified clearance or land approval. Underground utilities, soil, legal access and planting pits are not mapped here. The hardscape mask only affects candidate centres, not the cells used to measure sidewalk heat or solar shade.

Rebuild the screen with `python scripts/screen-planting-sites.py` and then `node eco/eligible.mjs`; retrain the shortlist and neural preview against the changed grid using the scripts in `eco`. Both paths still use SOLWEIG to evaluate or verify actual layout scenarios. The 596 m² shade benchmark in the archival verification docs predates this mask. The current default shade-only optimum is 500 m² and is not a thermal benefit figure.
