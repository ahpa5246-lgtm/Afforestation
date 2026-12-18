# VerdantIQ decision audit — Carlton pilot

The planner supports design review, not a planting permit or procurement order. Keep the solar footprint, thermal experiment, observed evidence and site feasibility separate.

| Decision | What the application can support | Evidence still needed |
|---|---|---|
| Shade where people walk | Compare uniform and shade-aware layouts under the same budget, irrigation cap, planting grid and sun position. The footway assessment counts newly shaded 2 m sample cells centred inside municipal footways once. It excludes carriageway/tram overlap. | Pedestrian counts or actual shade walks to assess exposure and validate the result; use different dates/hours to test whether the preference holds. |
| Heat | SOLWEIG computes UTCI for the existing district and tested layouts under two fixed weather presets. The ranking model only orders candidates; it does not compute the final thermal effects. | Independent field checks at street level. No claim of measured cooling, near-term forecasting or health outcomes. |
| Real species | The current crown profiles represent geometry, not species growth. The listed taxa illustrate profiles and cite a published trait. | Per-location root volume, soil, drainage, utilities, existing species mix, approved varieties and establishment-water data. Do not certify a species or infer irrigation need from a descriptive tolerance label. |
| Money and irrigation | Compare both modeled caps independently. Retain zero trees when no option fits; show what remains within the assumptions. For irrigation priority, the model seeks lower water use while retaining most of the best tested thermal relief. | Source a current nursery quote, planting/labour/maintenance costs and a site-specific watering schedule. |
| Dry soil, wet soil and humidity | Compare assumed irrigation limits and show evidence only for unsupported humidity/drainage questions. The rainfall record is station evidence, not a soil reading. | Soil and drainage measurements, local weather observations and a validated water balance. Relative humidity is a different variable from soil moisture. |
| Air and smoke | Show sensor evidence with its limitations and official alerts, without computing a removal benefit. | Verified units and averaging periods, local emissions/dispersion data and an independently validated exposure model. Do not equate a new tree with a pollutant reduction. |
| Direct seed and future growth | No estimate where there is no local establishment and survival evidence. | Survival curves, establishment costs and growth observations. Do not label an assumed crown as a five- or ten-year prediction. |

## Reproduce the footway comparison

In the solar workbench, use 21 January 2026, 14:30 fixed AEST (UTC+10), AUD 8,000 and 350 L/week. The pilot compares 60 m² (uniform) with 84 m² (best tested) of newly shaded mapped footway samples. The best tested layout spends a modeled AUD 2,250 and uses 330 L/week. With zero irrigation both layouts add zero. At 12:00, the 350 L/week scenario compares 24 m² with 64 m², so do not present the 14:30 effect as all-day shade. These are grid estimates, not surveyed areas, shade quality, walking counts or validated cost and benefit.

## Before using a layout

Check the chosen path and hour, inspect every proposed planting centre, and request current quotes. Re-run with measured or bounded inputs. Compare against the simple plan and keep it if the proposed optimization does not make a material improvement.

### Report and interface follow-up

- The planting report classifies footway cells from the published footprint polygons, not a proxy based on whether a point is outside the square. An independent check compared the report classification with the Python raster for all 3,036 pilot cells: 1,578 footway cells, including 608 within the square study bounds, with zero differences. The square and footway summaries overlap; they must not be added together.
- The canopy-loss breakdown retains its original, explicitly narrower label: mapped paths **outside** the square study bounds. That metric is not a count of pedestrians or a forecast.
- The report CSV and planting GeoJSON label the species match as illustrative and keep site verification false. Never use either as a purchasing list.

### Existing-tree visualization

The municipal registry contains 685 records. The unchanged visual road-conflict screen retains 655 records for the street scene; 634 use 15 taxon-linked crown archetypes, and 21 use a neutral fallback. They share batched meshes with stable visual variations seeded by inventory ID. The London plane specimen remains available, and the new palm geometry uses radial fronds. The render approximates branches, shape and size; it neither measures existing tree dimensions nor changes the planner's assumed crowns, costs or water demand.

References: [municipal tree registry](https://data.melbourne.vic.gov.au/explore/dataset/trees-with-species-and-dimensions-urban-forest/), [VicFlora smooth-barked apple](https://vicflora.rbg.vic.gov.au/flora/taxon/a15b65cd-87d5-4347-a75c-c5d9cc6d5427), [NSW Flora cabbage-tree palm](https://plantnet.rbgsyd.nsw.gov.au/cgi-bin/NSWfl.pl?lvl=sp&name=Livistona~australis~&page=nswfl), [NC State ginkgo](https://plants.ces.ncsu.edu/plants/ginkgo-biloba/), [pin oak](https://plants.ces.ncsu.edu/plants/quercus-palustris/), and [London plane](https://plants.ces.ncsu.edu/plants/platanus-x-acerifolia/). The [pinned November station archive](https://www.bom.gov.au/climate/dwo/202611/html/IDCJDW3033.202611.shtml) supports the monthly recorded rainfall total, not moisture at a planting site.
