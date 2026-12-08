import assert from 'node:assert/strict'
import {test} from 'node:test'
import {cityFill} from '../src/scene-lighting.js'

test('lift shadows only in the ordinary 3D Orbit view',()=>{
 const orbit={architecture:true,camera:'orbit',holographic:false,analytical:false}
 assert.ok(cityFill(orbit)>1.68&&cityFill(orbit)<2.45)
 for(const camera of ['top','park','street','lygon','candidate'])
  assert.equal(cityFill({...orbit,camera}),1.68)
 assert.equal(cityFill({...orbit,analytical:true}),1.68)
 assert.equal(cityFill({...orbit,holographic:true}),2.45)
 assert.equal(cityFill({...orbit,architecture:false}),2.45)
})
