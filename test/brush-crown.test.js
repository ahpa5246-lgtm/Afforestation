import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createBrushCrown} from '../src/brush-crown.js'

test('paint caps are deterministic bounded three-dimensional solids with pigment',()=>{
 const a=createBrushCrown(74,44),b=createBrushCrown(74,44),c=createBrushCrown(149,44)
 const p=a.getAttribute('position'),color=a.getAttribute('color')
 assert.equal(a.userData.deposits,44)
 assert.equal(p.count,color.count)
 assert.equal(p.count,a.getAttribute('brushLocal').count)
 assert.equal(p.count,a.getAttribute('normal').count)
 assert.deepEqual(p.array,b.getAttribute('position').array)
 assert.notDeepEqual(p.array,c.getAttribute('position').array)
 assert.ok(p.array.every(x=>Number.isFinite(x)&&Math.abs(x)<1.45))
 assert.ok(new Set(color.array).size>30)
 assert.ok(a.boundingSphere.radius>0.9&&a.boundingSphere.radius<1.55)
})
