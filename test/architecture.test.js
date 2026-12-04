import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const city=JSON.parse(readFileSync(new URL('../public/data/carlton-architecture.json',import.meta.url)))
test('the architectural layer is a bounded, complete set of measured municipal building tiers',()=>{
 assert.deepEqual(city.origin,[144.965761,-37.803148])
 assert.equal(city.source,'https://data.melbourne.vic.gov.au/explore/dataset/2023-building-footprints/')
 assert.equal(city.license,'CC BY')
 assert.equal(city.buildings.length,984)
 assert.equal(city.buildings.length,city.count)
 assert.equal(city.count,city.sourceRows)
 assert.equal(new Set(city.buildings.map(b=>b.id)).size,453)
 assert.equal(Object.values(city.roofClasses).reduce((a,b)=>a+b,0),city.count)
 for(const b of city.buildings){
  assert.ok(Number.isFinite(b.y)&&Number.isFinite(b.h)&&b.h>0)
  assert.ok(Object.hasOwn(city.roofClasses,b.roof))
  for(const ring of b.rings){
   assert.ok(ring.length>=4)
   assert.deepEqual(ring.at(0),ring.at(-1))
   assert.ok(ring.every(p=>p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<470)))
  }
 }
})
