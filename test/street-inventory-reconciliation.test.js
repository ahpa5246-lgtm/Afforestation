import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {visibleInventory} from '../src/street-geometry.js'

test('pinned city registry and road inventory reconcile with presentation-only exclusions',()=>{
 const registry=JSON.parse(gunzipSync(readFileSync(new URL('../data/carlton.json.gz',import.meta.url))))
 const roads=JSON.parse(readFileSync(new URL('../data/carlton-road-surfaces.json',import.meta.url)))
 assert.equal(registry.trees.length,685)
 assert.equal(roads.records,1901)
 assert.equal(Object.values(roads.counts).reduce((a,b)=>a+b,0),1901)
 assert.equal(roads.medianTrees.length,180)
 const rendered=visibleInventory(registry.trees,roads)
 assert.equal(rendered.length,655)
 assert.equal(registry.trees.length-rendered.length,30)
 assert.equal(registry.trees.length,685)
})
