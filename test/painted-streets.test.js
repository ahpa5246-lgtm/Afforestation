import test from 'node:test'
import assert from 'node:assert/strict'
import {planeStudyEnabled} from '../src/lygon-plane.js'
import {strokeField,surfacePaint} from '../src/pigment-atlas.js'
test('London plane study is explicit and leaves the ordinary city free of a one-off overlay',()=>{
 for(const search of ['', '?tree-study=0','?unrelated=1','?tree-study=true'])assert.equal(planeStudyEnabled(search),false)
 assert.equal(planeStudyEnabled('?tree-study=1'),true)
})
test('stable world-space brush shapes vary in hue, size and coverage at two scales',()=>{
 const a=strokeField(500,256),b=strokeField(500,256),c=strokeField(501,256)
 assert.deepEqual(a,b);assert.notDeepEqual(a,c)
 for(const kind of ['glaze','body','bristle']){
  const shape=a.filter(s=>s.layer===kind)
  assert.ok(shape.length>12)
  assert.ok(new Set(shape.map(s=>s.color)).size>4)
 }
 assert.ok(a.every(s=>s.x>=0&&s.x<256&&s.y>=0&&s.y<256&&s.w>s.h&&s.h>0))
 assert.ok(surfacePaint.city.angle!==surfacePaint.street.angle)
 assert.ok(surfacePaint.foliage.scale>surfacePaint.city.scale)
})
