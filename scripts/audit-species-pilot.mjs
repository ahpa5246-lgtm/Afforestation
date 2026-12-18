import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import highs from 'highs'
import {buildStudy, fixedLayoutStress, makeOptions, plan, sunAt} from '../src/model.js'
import {solveExact} from '../src/exact.js'

const data=JSON.parse(gunzipSync(readFileSync(new URL('../data/carlton.json.gz',import.meta.url))))
const solver=await highs()
const sun=sunAt(data.origin,'2026-01-21',14.5)
const study=buildStudy(data,sun)
const options=makeOptions(study,sun)
for(const water of [0,350,900]){
 const caps={budget:8000,water}
 for(const family of ['medium-only','mixed']){
  const candidates=family==='medium-only'?options.filter(o=>o.k===1):options
  const uniform=plan(candidates,{...caps,mode:'baseline',uniformProfile:1})
  const greedy=plan(candidates,caps)
  const exact=solveExact(solver,candidates,caps)
  assert.equal(exact.state,'optimal')
  assert.ok(exact.plan.area>=Math.max(greedy.area,uniform.area))
  const stress=fixedLayoutStress(study,sun,greedy.picks.map(o=>[...o.p,o.k]),caps)
  if(!stress)assert.equal(exact.plan.area,0)
  else {
   assert.equal(stress.base.area,greedy.area)
   assert.equal(stress.base.cost,greedy.cost)
   assert.equal(stress.base.water,greedy.water)
   assert.ok(stress.base.fits&&stress.smallerCrown.area<=stress.base.area)
  }
  const fixedSites=family==='mixed'&&greedy.picks.length?[0,1,2].map(k=>{
   const layout=greedy.picks.map(({p})=>[...p,k])
   const r=fixedLayoutStress(study,sun,layout,caps).base
   const chosen=layout.map(([x,z])=>[x,z])
   const spacingOk=chosen.every((p,i)=>chosen.slice(0,i).every(q=>
    Math.hypot(p[0]-q[0],p[1]-q[1])>=Math.max(8,candidates.find(o=>o.k===k).profile.radius*1.7)))
   return {k,...r,spacingOk}
  }):[]
  console.log(JSON.stringify({family,...caps,uniformM2:uniform.area,greedyM2:greedy.area,exactM2:exact.plan.area,stress,fixedSites}))
 }
}
