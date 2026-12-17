# Carlton painterly city preview implementation plan

- Add a browser regression for the painted city, reversible reference view, camera movement, and unstyled analysis grid.
- Vendor the pinned MIT paint-texture generator with its notice, and attach it to eligible Three.js materials only. Pigment is sampled in surface coordinates, not screen coordinates.
- Add a City model appearance checkbox to Layers. Apply pigment to the synthetic architecture, foliage and landscaping only; neutralize in Map, thermal overlays, survey, and Analysis grid. Don't touch model inputs or Photomesh.
- Build, run the model tests, inspect shader compilation, and capture the Lygon and Orbit results in Chromium.
