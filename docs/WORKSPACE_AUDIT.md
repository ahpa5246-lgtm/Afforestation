# Workspace audit: one map, three kinds of tools

## The path a person follows

- **Inspect the city.** The city opens on the existing district. No automatically generated planting layout is shown as if it were part of the district. The buttons above the map choose the underlying representation. **Layers** changes visibility and rendering style, not simulation parameters.
- **Ask a planning question.** Open **Analyze** and pick one of three different questions: *Plan planting* (SOLWEIG, cost and irrigation constraints); *Canopy loss* (historical canopy counterfactual and pedestrian heat); or *Compare shade* (geometric daylight, not a temperature). Only the controls for the chosen question are shown. The detailed solar solver remains linked from the solar comparison and available directly at `#plans`.
- **Read or clear the result.** The tray and persistent footer name the active map layer. Changing tools does not silently replace that layer. If a long calculation finishes while another tool is open, it keeps its results in its own panel and waits for **Show overlay**. **Clear map result** returns to the existing district without deleting the saved result or changing the camera.
- **Check observations separately.** **Observe** opens the station feed, not a simulation. Stale readings remain marked, timestamps use Melbourne local time, and observations never change a controlled experiment. When the review backend is unavailable, the task panel explains that the existing city and solar shade tools still work and links to the setup guide.

## Friction removed

| Before | After |
| --- | --- |
| The same view and layer controls appeared in two places. | Base view selectors sit above the map; building and inventory visibility live in Layers. Photomesh-specific settings are linked inside Layers when that view is active. |
| Canopy loss opened a different side of the canvas from planting; observations lived between unrelated forms. | One tray for analyses, a separate entry for observations, and consistent focus and Escape behavior. |
| Proposed trees appeared immediately in the city; a returned async result could replace another task’s selected map. | Existing district first, explicit map state, and results no longer take over another active workflow. |
| If the static build had no backend, the user discovered this only after pressing Run. | Availability is checked as the dependent task opens; static or disconnected mode has a visible explanation. |
| The introduction described only shade, and the framework offered no evidence links for newer models. | Briefing and evidence now describe the distinct roles and link to the relevant methods. |

## Regression checks

In the review service run, confirm the opening view has no proposals. Run both thermal analyses, switch weather, inspect one result, open Observe, clear the map, and recall the result. The browser tests exercise these paths, the edge case of AUD 2, actual download, an intentionally delayed real SOLWEIG response, keyboard focus return, mobile reflow, missing input data, non-WebGL fallback, and a failed municipal tile stream. The independent networked streaming smoke is optional.

Scope has not changed: one Melbourne pilot; still no field validation of thermal effects, personal exposure or health counts, pollution-dispersion prediction, or new public alerting. These are limitations, not missing buttons.
