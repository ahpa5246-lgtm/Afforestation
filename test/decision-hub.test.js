import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {routeForHub, shouldRotate, goalTone} from '../src/hub-policy.js'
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
test('goals link to real workflows and use independent render-only tones',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
 for(const [goal,href,task] of [['observe','twin','observe'],['understand','twin','loss'],['intervene','twin','planting'],['compare','plans'],['decide','evidence']]){
   const tag=html.match(new RegExp('<a[^>]+data-hub-goal="'+goal+'"[^>]*>'))?.[0]??''
   assert.ok(tag.includes('href="#'+href+'"'),goal)
   if(task)assert.ok(tag.includes('data-open-task="'+task+'"'),goal)
 }
 assert.equal(goalTone('observe'),'scan');assert.equal(goalTone('understand'),'heat');assert.equal(goalTone('intervene'),'natural')
})
