import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildWalkSpace, isWalkDrag, walkingDelta} from '../src/city-walk.js'
const rectangle=(a,b,c,d)=>[[a,b],[a,d],[c,d],[c,b],[a,b]]
const box={y:0,h:9,rings:[rectangle(-2,-4,2,4)]}

test('left drag is distinguished from a click without letting tiny trackpad jitter cancel taps',()=>{
 assert.equal(isWalkDrag(2,3),false)
 assert.equal(isWalkDrag(5,4),true)
 assert.equal(isWalkDrag(5,4,true),false)
 assert.equal(isWalkDrag(11,0,true),true)
 assert.deepEqual(walkingDelta(2,3,[0,-1]),[2,-3])
})

test('walker clears edges, holes remain accessible, and elevated structures do not block feet',()=>{
 const space=buildWalkSpace([box,{y:10,h:9,rings:[rectangle(8,8,14,14)]},
 {y:0,h:7,rings:[rectangle(16,16,25,25),rectangle(18,18,23,23)]}])
 assert.equal(space.open([0,0]),false)
 assert.equal(space.open([2.22,0]),false)
 assert.equal(space.open([2.8,0]),true)
 assert.equal(space.open([10,9]),true)
 assert.equal(space.open([19,19]),true)
 assert.equal(space.open([303,0]),false)
 assert.equal(space.line([-9,0],[9,0]),false)
})

test('a route goes around a building instead of taking a shortcut through it',()=>{
 const space=buildWalkSpace([box]), start=[-9,0], end=[9,0]
 const route=space.route(start,end)
 assert.ok(route.length>=2)
 assert.deepEqual(route.at(-1),end)
 for(let i=0;i<route.length;i++)assert.ok(space.line(i?route[i-1]:start,route[i]))
 assert.equal(space.route(start,[1,1]),null)
 assert.deepEqual(space.route(start,[-5,0]),[[-5,0]])
})

test('street grab moves forward on a downward drag at different headings',async()=>{
 const {streetDrag,lookAngles,scrollLook,touchPair}=await import('../src/city-walk.js')
 for(const heading of [[0,-1],[1,0],[.6,-.8],[-.707,.707]]){
  const forwards=(delta)=>delta[0]*heading[0]+delta[1]*heading[1]
  assert.ok(forwards(streetDrag(0,40,heading))>0)
  assert.ok(forwards(streetDrag(0,-40,heading))<0)
  assert.ok(forwards(streetDrag(0,-40,heading,true))>0)
 }
 assert.ok(lookAngles(0,0,30,0).yaw>0)
 assert.ok(lookAngles(0,0,0,-30).pitch>0)
 assert.equal(scrollLook({deltaX:32,deltaY:5,deltaMode:0}),32)
 assert.equal(scrollLook({deltaX:0,deltaY:60,deltaMode:0}),null)
 assert.equal(scrollLook({deltaX:40,deltaY:0,deltaMode:0,ctrlKey:true}),null)
 assert.equal(scrollLook({deltaX:0,deltaY:25,deltaMode:0,shiftKey:true}),25)
 assert.deepEqual(touchPair([{x:10,y:20},{x:40,y:60}]),{x:25,y:40,distance:50})
})
