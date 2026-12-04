# Carlton architectural city view

The default **City model** uses the City of Melbourne open-data release [2023 Building Footprints](https://data.melbourne.vic.gov.au/explore/dataset/2023-building-footprints/) (portal label: CC BY; attribution appears on the map). It is not an aerial textured mesh or a hand-modeled replica. **Photomesh** remains separately selectable when the original aerial appearance matters.

`python3 scripts/fetch-architecture.py` retrieves a single bounded export around Argyle Square and checks its count against the official records endpoint and its IDs for uniqueness. The bundled slice contains **984 building polygons for 453 structures**. Separate base and top elevations drive vertical tiers; coordinates are projected onto the same local axes as the analytical snapshot. The renderer extrudes the measured plan geometry, preserving courtyards and tier offsets. A shared relative AHD datum is used on a simplified flat map base; it is not terrain reconstruction.

The roof type field is preserved, but roof pitch, ridgelines, façades and materials are not measured here. Caps therefore show the simplified envelope, not a survey of the roof. The material colours are illustrative. Existing trees are shown at city inventory locations, with indicative sizes. New trees represent selected scenarios, not installed trees.

**Shade analysis** still uses the earlier verified snapshot and does not consume this display-only layer. Changing city view does not recalculate or change the planning result. The new view loads the bundled city slice rather than contacting ArcGIS.
