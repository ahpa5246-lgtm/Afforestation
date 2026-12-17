import {copyFile, mkdir} from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const out = new URL('dist/licenses/', root)
await mkdir(out, {recursive: true})

const notices = {
 'Cesium-LICENSE.md': 'node_modules/cesium/LICENSE.md',
 'Cesium-ThirdParty.json': 'node_modules/cesium/ThirdParty.json',
 'HiGHS-LICENSE.txt': 'node_modules/highs/LICENSE',
 'Three-LICENSE.txt': 'node_modules/three/LICENSE',
 'SunCalc-LICENSE.txt': 'node_modules/suncalc/LICENSE',
 'RBush-LICENSE.txt': 'node_modules/rbush/LICENSE',
 'Quickselect-LICENSE.txt': 'node_modules/quickselect/LICENSE',
 'Tabler-LICENSE.txt': 'src/vendor/TABLER-LICENSE.txt',
 'Paint-LICENSE.txt': 'src/vendor/PAINT-LICENSE.txt',
 'EZ-TREE-LICENSE.txt': 'src/vendor/EZ-TREE-LICENSE.txt',
}
await Promise.all(Object.entries(notices).map(([name, from]) =>
 copyFile(new URL(from, root), new URL(name, out))
))
