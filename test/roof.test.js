import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {roofFor} from '../src/roof.js'
const rect=[[0,0],[12,0],[12,5],[0,5],[0,0]]
const cross=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0])
const projected=model=>model.faces.reduce((sum,[a,b,c])=>sum+Math.abs(cross(a,b,c))*.5,0)
for(const roof of ['Gable','Hip','Shed','Pyramid'])test(roof+' uses the complete measured rectangle without increasing the recorded top',()=>{
 for(const rings of [[rect],[rect.slice().reverse()],[rect.map(([x,y])=>[(x-y)/Math.SQRT2+30,(x+y)/Math.SQRT2-16])]]){
  const model=roofFor({h:7,rings,roof})
  const vertices=model.faces.flat()
  assert.ok(model.eave<7)
  assert.ok(Math.abs(projected(model)-60)<1e-8)
  assert.equal(Math.max(...vertices.map(p=>p[1])),7)
  assert.equal(Math.min(...vertices.map(p=>p[1])),model.eave)
 }
})
test('unreliable or incompatible outlines retain the measured flat envelope',()=>{
 for(const [rings,roof,h] of [
  [[rect],'Unknown',7],[[rect],'Flat',7],[[rect],'Gable',1.2],
  [[rect,[[1,1],[2,1],[2,2],[1,2],[1,1]]],'Hip',7],
  [[[[0,0],[12,0],[12,5],[4,5],[4,9],[0,9],[0,0]]],'Gable',7],
  [[[[0,0],[12,0],[7,5],[0,5],[0,0]]],'Shed',7],
 ])assert.equal(roofFor({rings,roof,h}),null)
})
test('all modeled municipal roofs stay inside the given vertical envelope',()=>{
 const city=JSON.parse(readFileSync(new URL('../public/data/carlton-architecture.json',import.meta.url)))
 const supported=city.buildings.map(roofFor).filter(Boolean)
 assert.equal(supported.length,265)
 for(const building of city.buildings){
  const model=roofFor(building);if(!model)continue
  assert.ok(model.faces.every(face=>face.every(([x,y,z])=>[x,y,z].every(Number.isFinite)&&y>=0&&y<=building.h)))
  assert.ok(projected(model)>0)
 }
})
