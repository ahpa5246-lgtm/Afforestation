import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {roadLookup, visibleInventory, interiorMark} from '../src/street-geometry.js'
const doc=JSON.parse(readFileSync('data/carlton-road-surfaces.json'))
const saved=JSON.parse(gunzipSync(readFileSync('data/carlton.json.gz')))
test('the classified surfaces cover the rendered platform',()=>assert.equal(doc.half,282.5))
test('display suppresses conflicting trunks without changing registered trees or median trees',()=>{
 const trees=visibleInventory(saved.trees,doc), ids=new Set(trees.map(t=>t.id)), at=roadLookup(doc.surfaces)
 assert.equal(saved.trees.length,685)
 assert.ok(trees.length<685)
 assert(doc.carriagewayConflicts.every(id=>!ids.has(id)))
 assert(doc.medianTrees.every(id=>ids.has(id)))
 assert(!trees.some(t=>(at('carriageway',...t.p)||at('tram',...t.p))&&!at('footway',...t.p)&&!at('medianGravel',...t.p)&&!at('medianGrass',...t.p)&&!at('medianPaved',...t.p)))
})
test('white marks cannot straddle road edges or median holes',()=>{
 const square=[[0,0],[10,0],[10,10],[0,10],[0,0]], hole=[[3,3],[7,3],[7,7],[3,7],[3,3]]
 const at=roadLookup({carriageway:[[square,hole]],medianPaved:[[hole]]})
 const paved=(x,z)=>at('carriageway',x,z)&&!at('medianPaved',x,z)
 assert.equal(interiorMark(paved,1,5,.12,2,0),true)
 assert.equal(interiorMark(paved,5,5,.12,2,0),false)
 assert.equal(interiorMark(paved,1,5,.12,12,Math.PI/2),false)
 assert.equal(interiorMark(paved,5,5,.12,8,0),false)
})
