import {test} from 'node:test'
import assert from 'node:assert/strict'
import {softenContour} from '../src/painterly-contour.js'

test('softened tips insert two points near each corner, without expanding the outline',()=>{
 const rim=[[-1,0],[0,-1],[1,0],[0,1]]
 const got=softenContour(rim,.22)
 assert.equal(got.length,8)
 assert.deepEqual(got.slice(0,2),[[-.78,.22],[-.78,-.22]])
 assert.ok(got.every(([x,y])=>Math.abs(x)+Math.abs(y)<=1.00000001))
 assert.deepEqual(rim,[[-1,0],[0,-1],[1,0],[0,1]])
})
