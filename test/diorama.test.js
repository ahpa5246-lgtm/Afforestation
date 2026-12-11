import {test} from 'node:test'
import assert from 'node:assert/strict'
import {swatches,paintSwatch,contactWash} from '../src/diorama-paint.js'

test('artist materials are deterministic repeatable bounded RGBA tiles',()=>{
 for(const name of Object.keys(swatches)){
  const a=paintSwatch(name), b=paintSwatch(name)
  assert.equal(a.length,128*128*4)
  assert.deepEqual(a,b)
  assert.ok(a.every((v,i)=> i%4===3?v===255:v>=40&&v<=255))
  assert.ok(new Set(a).size>12)
  for(let y=0;y<128;y++){
   for(let c=0;c<4;c++)assert.equal(a[(y*128)*4+c],a[(y*128+127)*4+c])
  }
  assert.deepEqual(a.slice(0,128*4),a.slice(-128*4))
 }
})
test('material families have distinct local marks and shared scale',()=>{
 assert.equal(new Set(Object.values(swatches).map(x=>x.metres)).size,8)
 assert.notDeepEqual(paintSwatch('brick'),paintSwatch('stone'))
 assert.notDeepEqual(paintSwatch('asphalt'),paintSwatch('grass'))
})
test('ground-contact tint is local to the wall base, not an analytical shadow',()=>{
 assert.equal(contactWash(-2),contactWash(0))
 assert.ok(contactWash(0)>contactWash(.5))
 assert.ok(contactWash(.5)>contactWash(1))
 assert.equal(contactWash(1.6),0)
 assert.equal(contactWash(40),0)
})
