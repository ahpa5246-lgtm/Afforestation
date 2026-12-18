import {test} from 'node:test'
import assert from 'node:assert/strict'
import {surfacePaint,strokeField} from '../src/pigment-atlas.js'

test('oil study uses material-specific scales, grain and slab layout',()=>{
 const {city,paving,tarmac,foliage}=surfacePaint
 assert.ok(paving.slab)
 assert.ok(!tarmac.slab && !city.slab)
 assert.ok(paving.angle!==tarmac.angle && tarmac.angle!==city.angle)
 assert.ok(foliage.scale>city.scale)
 assert.ok(tarmac.stretch>=1.8)
 for(const swatch of [city,paving,tarmac,foliage]){
  assert.ok(swatch.impasto>0 && swatch.impasto<.4)
 }
})

test('the impasto field contains dry bristle lanes on top of some broad deposits',()=>{
 const field=strokeField(500)
 assert.deepEqual(field,strokeField(500))
 assert.ok(field.some(d=>d.layer==='body' && d.bristles>=4))
 assert.ok(field.some(d=>d.layer==='glaze' && d.w>60))
 assert.ok(field.every(d=>d.bristles>=0 && d.bristles<=14))
})
