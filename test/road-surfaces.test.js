import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {inPoly} from '../src/model.js'

const data=JSON.parse(readFileSync(new URL('../data/carlton-road-surfaces.json',import.meta.url)))
const analysis=JSON.parse(gunzipSync(readFileSync(new URL('../data/carlton.json.gz',import.meta.url))))
const among=(p,group)=>group.some(polygon=>inPoly(p,polygon))
const medians=[...data.surfaces.medianGravel,...data.surfaces.medianPaved,...data.surfaces.medianGrass]
const byId=new Map(analysis.trees.map(t=>[t.id,t]))

test('render-only road surfaces retain the bounded source inventory and all analytical tree records',()=>{
 assert.deepEqual(data.origin,analysis.origin)
 assert.equal(data.half,282.5)
 assert.ok(data.records>804)
 assert.ok(data.counts.carriageway>123)
 assert.ok(data.counts.medianGravel+data.counts.medianPaved+data.counts.medianGrass>42)
 assert.ok(data.counts.kerb>219)
 assert.equal(Object.values(data.counts).reduce((a,b)=>a+b,0),data.records)
 assert.equal(analysis.trees.length,685)
 assert.equal(new Set(data.medianTrees).size,data.medianTrees.length)
 assert.ok(new Set(data.carriagewayConflicts).size>=8)
 for(const id of data.medianTrees) {
  assert(byId.has(id))
  assert(!data.carriagewayConflicts.includes(id))
  assert(among(byId.get(id).p,medians))
 }
 for(const id of data.carriagewayConflicts){
  const tree=byId.get(id)
  assert(tree)
  assert(among(tree.p,[...data.surfaces.carriageway,...data.surfaces.tram]))
  assert(!among(tree.p,medians))
 }
})

test('tree seen between the Lygon travel directions lies in municipal median, not the carriageway',()=>{
 for(const id of ['1831333','1831428','1831540','1831345','1831509']){
  const tree=byId.get(id)
  assert(among(tree.p,medians),id)
  assert(!among(tree.p,data.surfaces.carriageway),id)
 }
})
