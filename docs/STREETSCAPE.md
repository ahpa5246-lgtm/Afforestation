# Carlton streetscape review

City model uses the existing 2023 City of Melbourne building footprints and
levels. Its new paved surfaces reuse all 224 bounded polygons in the
[municipal Footpaths snapshot](https://data.melbourne.vic.gov.au/explore/dataset/footpaths/)
under CC BY 4.0, including holes and the roughly circular paving outline in
Argyle Square. The documented
[Argyle Square Piazza](https://citycollection.melbourne.vic.gov.au/argyle-square-piazza/)
informed the porphyry color and sundial motif. The sundial marks, seating,
kerb profiles, shopfronts, awnings, balcony rails and roof finishes are
interpretive render details, not site measurements or records of current businesses.

Recorded locations of 685 public trees remain unchanged. The architecture
view renders nearby silhouettes from branching trunks and crown clusters with
suggestive species categories and existing DBH as a size cue, not measured trees or
canopy hydraulics. Distant trees use simpler instanced geometry. Cameras
**Street** and **Lygon** frame two locations in the architecture layer only.

No visual detail enters SOLWEIG, the canopy-change experiment, the neural
preview, the shade solver or exported geometry. Photomesh still shows the
separate municipal photographic survey and is not replaced by these estimates.

## Road/median correction

The previous architecture view painted the entire road reserve as asphalt.
That made the genuine tree-lined median of Lygon Street look like traffic lanes
containing trees. The City model now distinguishes carriageway, actual kerb
polygons, gutters, footways, and gravel and paved medians using the City of
Melbourne's [road-surface records](https://data.melbourne.vic.gov.au/explore/dataset/road-segments-with-surface-type/information/).
The capture has 804 source records and a 336 × 336 m local boundary. Surfaces
are clipped, grouped, and lightly simplified for display. Beyond that boundary
the older, less detailed road reserve is an explicit visual fallback.

57 inventoried trunks line up with mapped median surfaces within the capture.
Eight inventory coordinates are more than a positional tolerance into a mapped
carriageway and outside a mapped median or footway. Those eight trees are not
drawn as trunks in the **City model**; their source records are retained
unchanged, along with all analytical tree inputs. This does not infer whether a
street tree was moved, whether a road changed, or which source is more recent.
The renderer does not infer lane striping, carriageway widths outside the
snapshot, or legal traffic directions. Rebuild this visual snapshot with the
Shapely-enabled `scripts/fetch-road-surfaces.py`.

The road-surface import uses the same local conversion as the original city,
footpaths and GeoJSON output (111,000 m per latitude degree, with the same
longitude scale). This removes the previous north/south alignment offset in
road render geometry; it does not change measured accuracy or the analytics
projection. The holographic style now retains the same physical road and
median silhouettes with a different color palette.
