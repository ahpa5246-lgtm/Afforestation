import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {mapLabelAt, grateHeight, nearestEdgeAngle} from '../src/ground-detail-spec.js'
const d=JSON.parse(readFileSync(new URL('../data/carlton-ground-details.json',import.meta.url)))
const f=JSON.parse(readFileSync(new URL('../data/carlton-street-furniture.json',import.meta.url)))
test('same projection and surveyed rack, drain, and street assets remain traceable',()=>{
 assert.deepEqual(d.origin,f.origin)
 assert.equal(d.license,'CC BY 4.0')
 assert.ok(f.counts.rack>100)
 assert.equal(new Set(d.grates.map(x=>x[0])).size,d.grates.length)
 for(const [id,x,z,len,w,kind] of d.grates){
  assert(Number.isInteger(id)&&Math.max(Math.abs(x),Math.abs(z))<=d.half)
  assert(len>0&&len<5&&w>0&&w<2&&kind!=='Submerged')
 }
 assert(d.streets.some(([n])=>n==='Lygon Street'))
})
test('place labels on source centre lines, not soft interpolation off the street',()=>{
 assert.deepEqual(mapLabelAt([[0,0],[8,0],[8,4]],9),[8,1,Math.PI/2])
 assert.deepEqual(mapLabelAt([[0,0],[0,5]],-1),[0,0,Math.PI/2])
 assert.equal(mapLabelAt([[0,0],[0,0]],2),null)
})
test('grates keep display clearance and rotation without inventing moved locations',()=>{
 const roads=(k,x)=>k==='footway'&&x>1 || k==='gutter'&&x<0
 assert.equal(grateHeight(roads,0,0),.247)
 assert.equal(grateHeight(roads,2,0),.289)
 assert.equal(nearestEdgeAngle(1,2,[[[0,0],[0,6]],[[5,0],[8,0]]]),-Math.PI/2)
})
