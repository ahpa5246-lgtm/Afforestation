import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {routeForHub, shouldRotate, meshPulse} from '../src/hub-policy.js'
test('default lands on goals but existing city and comparison deep links survive',()=>{
 assert.equal(routeForHub(''),'overview');assert.equal(routeForHub('#twin'),'twin')
 assert.equal(routeForHub('#plans'),'plans');assert.equal(routeForHub('#evidence'),'evidence')
})
test('illustration pauses offscreen, when requested or under reduced-motion',()=>{
 assert.equal(shouldRotate(true,true,false,false),true)
 assert.equal(shouldRotate(false,true,false,false),false)
 assert.equal(shouldRotate(true,false,false,false),false)
 assert.equal(shouldRotate(true,true,true,false),false)
 assert.equal(shouldRotate(true,true,false,true),false)
})
test('goals link to real workflows without decorative mode buttons',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
 for(const [goal,href,task] of [['observe','twin','observe'],['understand','twin','loss'],['intervene','twin','planting'],['compare','plans'],['decide','evidence']]){
   const tag=html.match(new RegExp('<a[^>]+data-hub-goal="'+goal+'"[^>]*>'))?.[0]??''
   assert.ok(tag.includes('href="#'+href+'"'),goal)
   if(task)assert.ok(tag.includes('data-open-task="'+task+'"'),goal)
 }
 assert.doesNotMatch(html,/data-hub-tone|hub-specimen-tag|hub-scale/)
})

test('mesh fades into and out of the parent tree during rotation',()=>{
 assert.ok(meshPulse(0)>0)
 assert.equal(meshPulse(Math.PI*.22),1)
 assert.equal(meshPulse(Math.PI*.72),0)
 let maxJump=0,lo=1,hi=0,previous=meshPulse(0)
 for(let i=1;i<=628;i++){
  const x=meshPulse(i*.01)
  maxJump=Math.max(maxJump,Math.abs(x-previous));previous=x
  lo=Math.min(lo,x);hi=Math.max(hi,x)
  assert.ok(Math.abs(x-meshPulse(i*.01+Math.PI*2))<1e-10,'one turn repeats the cycle')
 }
 assert.equal(lo,0);assert.equal(hi,1);assert.ok(maxJump<.022)
})
