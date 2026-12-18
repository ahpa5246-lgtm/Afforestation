# Painted Carlton: what follows the map and what follows the brush

The **City model** is a geographically anchored illustration of a pilot around
Argyle Square and Lygon Street, not a live or surveyed digital twin. The
architectural layer uses 984 records covering 453 distinct structures from the
City of Melbourne's May 2023 building-footprint capture. The polygon boundaries,
source attributes and coordinate transform can be checked against the [municipal
release](https://discover.data.vic.gov.au/dataset/2023-building-footprints).
Invented façade details, roof treatments, kerb fixtures, road paint, modeled
crowns and colors do not become observations. The optional [municipal
Photomesh](https://data.melbourne.vic.gov.au/explore/dataset/city-of-melbourne-3d-textured-mesh-photomesh-2020/information/)
is a separate May 2020 capture, not current imagery. The analysis grid keeps
its previously versioned 2020 building and 2021 canopy inputs. All 984 ordered polygons and stored attributes matched the municipal export when rechecked on 18 December 2026.

The painted street view renders 655 eligible mapped tree records (634 matched
to 15 illustrative geometry archetypes; the remainder use a general fallback).
The planning snapshot retains all 685 municipal tree records, independent of
the streetscape's display conflict screen. The live export in the study rectangle also had 685 IDs; their rounded positions, names and recorded trunk diameters matched the packaged data. The 30 hidden street meshes conflict with mapped carriageways; this is not evidence that those trees are missing on the ground. Crown shapes and crown dimensions are
artistic approximations; they are not individual laser scans. The registry
source is [Trees, with species and dimensions](https://data.melbourne.vic.gov.au/explore/dataset/trees-with-species-and-dimensions-urban-forest/).
The experimental London plane remains available only through the explicit
`?tree-study=1#twin` diagnostic view. The normal street shows that registered
tree at the same place with the family archetype used elsewhere, not an
unrelated replacement or duplicate.

## Render technique and references

- [SeloSlav](https://github.com/SeloSlav/threejs-stylized-paint-shader) (MIT): the previously vendored, credited surface sampler positions raised dabs on the 3D foliage. Bristle relief, warm accents and colored shade now vary across the same crowns rather than highlighting one specimen.
- [Afterglow](https://github.com/Leonxlnx/afterglow-painted-day) and [Maxime Heckel](https://blog.maximeheckel.com/posts/on-crafting-painterly-shaders/): studied for directional and world-anchored strokes. No project assets or code taken from either reference. A full-screen smoothing filter would also affect survey text and analysis, so it was not selected.
- [Three.js CanvasTexture](https://threejs.org/manual/en/canvas-textures.html): a single tiny procedural pigment field, with colored body strokes and thinner bristle tracks, is sampled before wind deformation. Buildings, roads and foliage use different brush scale and direction. No new runtime package, model download or network texture. The ground, façades and details keep their existing 3D geometry.
- [EZ-Tree](https://github.com/dgreenheck/ez-tree) (MIT): the study tree stays as a developmental tool; its most detailed reconstruction is not required in the walkable city.

Toggle **Layers → Painted materials** to compare at the same camera. The map,
holographic and thermal display modes remain independent; the treatment does not
alter the tree inventory, planting coordinates, canopies used for analysis or
optimum calculations.

## Oil study: reference-guided rendering

The new stroke field layers semi-opaque daubs and dry bristle tracks at
different scales. Brick, paving, tarmac, and foliage have different drag
directions, stroke widths, and pigment palettes. The pavement course and
paper sky are illustrative. Neither changes the underlying geographic data.
Cool-painted shade uses the scene's direct light fraction, not an overlay
drawn onto the imagery, and is not a new shade-analysis calculation.
Geometric strokes from the credited SeloSlav sampler still ride the near
canopies; the layered approach was informed by Afterglow. A more aggressive
screen-space alternative, [three-painterly](https://github.com/minchenlee/three-painterly),
was reviewed but not installed to keep stroke patterns camera-stable and
preserve markings. All additions are original or use the existing credited
dependencies; imagery from the supplied reference was not shipped.
