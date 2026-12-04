# Carlton thermal + observation pilot

A second experiment is available inside the city Inspector. The existing shade engine remains usable without Python. This is a local/review experiment, not a public alerting service or a verified air-quality model.

## Run the complete pilot

Prerequisites: Node 22.12+ and Python 3.11+ (tested on 3.12/Linux), with a platform supported by the pinned SOLWEIG wheel.

```sh
npm ci
npm run build
python3 -m venv .venv-eco
.venv-eco/bin/pip install -r eco/requirements.txt
.venv-eco/bin/python eco/serve.py
```

Open **http://127.0.0.1:4173**, then **Inspector → Resilience planner**. Enter the budget in AUD and irrigation cap in weekly litres and choose the canopy profile and experiment. Run the comparison and switch layouts over the same 3D city. For a failure-path check use AUD 2 or 0 L/week. **Observed conditions** is separate. A plain static server or GitHub Pages still runs the old shade tools, not SOLWEIG or the observation service.

## Observation provenance

- PM₂.₅: [City of Melbourne Microclimate Sensors Data](https://data.melbourne.vic.gov.au/explore/dataset/microclimate-sensors-data/) (CC BY 4.0), device ICTMicroclimate-08 at Swanston St Tram Stop 13, about 1.7 km from the pilot. We display the newest valid PM₂.₅ field for that station, its actual recorded time and place; we do not interpolate into Carlton or assign an EPA category to an unverified averaging interval/units convention. On 4 Dec 2026 the most recent non-null observation retrieved was dated 22 Nov and marked stale.
- Weather: [Bureau of Meteorology, Melbourne (Olympic Park)](https://www.bom.gov.au/products/IDV60901/IDV60901.95936.shtml), © Commonwealth of Australia. Selected station, timestamp, temperature, humidity and wind shown in a private local/review tool. No Bureau readings are bundled. Check [Bureau reuse terms](https://www.bom.gov.au/copyright) before public redistribution.
- The review service checks both feeds every 15 minutes while it is running, retaining its last valid result during outages, with a conservative 90-minute freshness check. The UI refreshes every 5 minutes. Missing, future-dated or old data never generate a reassuring air quality rating. Station observations are never fed into the controlled SOLWEIG experiments.
- [Official EPA AirWatch](https://www.epa.vic.gov.au/check-air-and-water-quality?type=air) is linked directly. Its [supported API](https://portal.api.epa.vic.gov.au/) needs registration and a subscription key; none was configured. This pilot does not mirror official alerts, issue safety recommendations, track greenhouse gases, ingest satellite detections, or predict smoke and fires.

## Thermal provenance

- [SOLWEIG](https://github.com/UMEP-dev/solweig) pinned to 0.1.0b104 calculates mean radiant temperature and the Universal Thermal Climate Index (UTCI), an outdoor human heat-stress index, not ambient temperature. Two declared artificial forcing sets share the pilot date/time; the output does not forecast a particular day. Radiation, ambient air temperature, wind speed and humidity are shared between baseline and proposed layouts.
- A 256 × 256 m context raster at 2 m uses measured municipal building footprints/heights and historic canopy outlines with a provisional 6 m canopy height. Local offsets use the same origin as the 3D scene. Flat terrain, default materials, full leaf canopy and the simplified proposed crown envelopes are modeling assumptions. The data do not describe paving material, crown transmissivity at each site, or local wind, and no field calibration was performed.
- Equal-area comparisons use open cells within the designated Argyle Square plot plus intersecting [City of Melbourne Footpaths](https://data.melbourne.vic.gov.au/explore/dataset/footpaths/) cells, with the same mask for all options. The 224 bounded CC BY 4.0 footpath records are transformed and stored in `eco/footpaths.json`; regenerate with `python eco/fetch-footpaths.py`. The score is area-weighted, not pedestrian occupancy. Do not read it as a citywide KPI.
- Uniform, shade-led and heat-prioritized candidates share the same vetted **model** grid (not a permit or verified planting site), canopy profiles, minimum spacing, budget and irrigation cap. The heat heuristic weights cells by baseline modeled UTCI, then SOLWEIG recalculates each resulting layout. Selection compares remaining area ≥32°C UTCI, then area ≥38°C, then mean UTCI and cost, with existing retained if preferable. It is the best of evaluated alternatives, not a proven thermal optimum. Cartographic colors show absolute modeled UTCI on a fixed scale so changing layouts does not rescale the legend.
- Profile heights, costs and irrigation demands are generic scenario assumptions, not species advice, invoices or watering prescriptions. Irrigation constrains the available portfolio; it does not simulate evapotranspiration, humidity or air cooling. The remaining heat-stress area is displayed instead of an unsupported number of extra trees needed. Verify growth rates, utility clearance and suitability independently before real planting.

## Verification

```sh
npm test
.venv-eco/bin/python -m unittest discover -s eco -p 'test_*.py'
# With the review server running on a distinct port:
ECO_URL=http://127.0.0.1:4174 npm run test:e2e -- --workers=2
```
