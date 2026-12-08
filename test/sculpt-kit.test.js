import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chooseWindow,frontDepth,kitNames,mouldingOrigin} from '../src/sculpt-spec.js'
test('the original glTF has every meshed facade prototype, materials, and a small payload',()=>{
 const b=readFileSync(new URL('../public/assets/streetscape/carlton-sculpt.glb',import.meta.url))
 assert.equal(b.toString('ascii',0,4),'glTF')
 assert.equal(b.readUInt32LE(4),2)
 assert.equal(b.length,b.readUInt32LE(8))
 assert.ok(b.length<350000)
 const j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)))
 assert.equal(j.asset.generator.includes('Blender'),true)
 assert.ok(j.meshes.length>=kitNames.length&&j.materials.length>=5)
 for(const name of kitNames){
  const node=j.nodes.find(v=>v.name===name)
  assert.ok(node&&node.children?.length>0,name)
 }
})
test('profile typologies are deterministic with towers reserved for the modern module',()=>{
 assert.equal(chooseWindow(true,17),'modern_window')
 assert.equal(chooseWindow(false,0),'heritage_window')
 assert.equal(chooseWindow(false,1),'brick_window')
 assert.ok(frontDepth(false)>frontDepth(true))
})
test('the facade basis keeps outward depth on the measured wall side, including reversed edges',()=>{
 const a=mouldingOrigin(5,7,1,0,0,-1,3,.16)
 const b=mouldingOrigin(8,7,-1,0,0,-1,0,.16)
 assert.deepEqual(a,b)
 assert.equal(a[1],6.84)
})
