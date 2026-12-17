# Painted city model

In the City model, use **Layers → Painted materials** to compare the painted and standard materials from the same camera. Painting is enabled in perspective city views by default. It pauses in Map, the analysis grid, thermal-overlay and holographic modes. The independent 2020 Photomesh renderer is untouched.

Existing walls, roof surfaces, street materials and tree instances are shaded with a deterministic packed brush texture. Three.js samples the brush field in surface coordinates in metres, before wind deformation; the marks do not track the camera or change the geometry. This is a graphic treatment, not a survey, new tree data, or a change to the planning calculations.

The packed paint texture generator is adapted from [threejs-stylized-paint-shader](https://github.com/SeloSlav/threejs-stylized-paint-shader/tree/8b7b006d65e73be9093dce393e792c53807094bb) by Martin Erlic. Only the generator from `src/paintTexture.ts` is used, translated to JavaScript. The VerdantIQ material integration is separate. See [the MIT license notice](../src/vendor/PAINT-LICENSE.txt), included in builds.
