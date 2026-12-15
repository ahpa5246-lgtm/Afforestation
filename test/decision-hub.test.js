import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {routeForHub, shouldRotate, frontMeshWeight} from '../src/hub-policy.js'
test('default lands on goals but existing city and comparison deep links survive',()=>{
 assert.equal(routeForHub(''),'overview');assert.equal(routeForHub('#twin'),'twin')
 assert.equal(routeForHub('#plans'),'plans');assert.equal(routeForHub('#evidence'),'evidence')
})
test('illustration pauses offscreen, when requested or under reduced-motion',()=>{
 assert.equal(shouldRotate(true,true,false),true)
 assert.equal(shouldRotate(false,true,false),false)
 assert.equal(shouldRotate(true,false,false),false)
 assert.equal(shouldRotate(true,true,true),false)
})
test('goals link to real workflows without decorative mode buttons',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
 for(const [goal,href,task] of [['observe','twin','observe'],['understand','twin','loss'],['intervene','twin','planting'],['compare','plans'],['decide','evidence']]){
   const tag=html.match(new RegExp('<a[^>]+data-hub-goal="'+goal+'"[^>]*>'))?.[0]??''
   assert.ok(tag.includes('href="#'+href+'"'),goal)
   if(task)assert.ok(tag.includes('data-open-task="'+task+'"'),goal)
 }
 assert.doesNotMatch(html,/data-hub-tone|hub-specimen-tag|hub-scale|hub-pause/)
})

test('a branch enters and leaves a stationary red zone as the tree rotates',()=>{
 const front=(angle)=>frontMeshWeight(2*Math.sin(angle),6,2*Math.cos(angle))
 assert.equal(front(0),1,'a front-facing branch is inside the zone')
 assert.equal(front(Math.PI),0,'the same branch is natural after it rotates to the back')
 assert.equal(front(Math.PI*2),1,'one full turn returns the branch to the same zone')
 assert.ok(frontMeshWeight(.2,6,.4)>0&&frontMeshWeight(.2,6,.4)<1,'the boundary blends rather than cuts')
 for(let i=0;i<360;i++){
  const r=i*Math.PI/180
  const weights=[0,Math.PI/2,Math.PI,3*Math.PI/2].map(d=>front(r+d))
  assert.ok(weights.some(m=>m>.92)&&weights.some(m=>m===0),'red and natural remain available at every angle')
 }
 const shader=readFileSync(new URL('../src/decision-hub-tree.js',import.meta.url),'utf8')
 assert.match(shader,/vMeshFieldWorld = \(modelMatrix \* vec4\(vWoodLocal, 1\.0\)\)\.xyz/)
 assert.doesNotMatch(shader,/uMeshPulse|uSweep|uPlane/)
})
