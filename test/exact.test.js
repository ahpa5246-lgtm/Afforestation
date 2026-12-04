import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import loadHighs from 'highs'
import {makeLP,solveExact} from '../src/exact.js'
import {sunAt,buildStudy,makeOptions} from '../src/model.js'
const engine=await loadHighs()
const profile={cost:2,water:1,radius:3}
const options=[
 {i:0,p:[0,0],profile,covers:[0,1]},{i:0,p:[0,0],profile,covers:[0,2]},
 {i:1,p:[10,0],profile,covers:[1,3,4]},{i:2,p:[16,0],profile,covers:[3,5]},
 {i:3,p:[32,0],profile,covers:[1,4,5]}
]
test('MILP agrees with independent exhaustive subset enumeration',()=>{
 for(const budget of [0,2,4,6,8])for(const water of [0,1,2,3]){
  let best=0
  for(let mask=0;mask<2**options.length;mask++){
   const active=options.filter((_,i)=>mask&(1<<i))
   if(active.length*2>budget||active.length>water)continue
   if(active.some((p,i)=>active.slice(0,i).some(q=>q.i===p.i||Math.abs(p.p[0]-q.p[0])<8)))continue
   best=Math.max(best,new Set(active.flatMap(x=>x.covers)).size)
  }
  const r=solveExact(engine,options,{budget,water})
  assert.equal(r.state,'optimal')
  assert.equal(r.plan.area,best*4)
 }
})
test('time limit and inconsistent objective are not certified',()=>{
 assert.equal(solveExact({solve:()=>({Status:'Time limit reached'})},options,{budget:4,water:2}).state,'unverified')
 assert.throws(()=>solveExact({solve:()=>({Status:'Optimal',ObjectiveValue:99,Columns:Object.fromEntries(options.map((_,i)=>['x'+i,{Primal:0}]))})},options,{budget:4,water:2}),/objective/)
 assert.throws(()=>makeLP(options,{budget:-1,water:1}),/limits/)
})
test('actual Carlton default reaches 596 square metres, matching independent prior formulation',()=>{
 const data=JSON.parse(fs.readFileSync(new URL('../public/data/carlton.json',import.meta.url)))
 const sun=sunAt(data.origin,'2026-01-21',14.5),opts=makeOptions(buildStudy(data,sun),sun)
 const r=solveExact(engine,opts,{budget:8000,water:900})
 assert.equal(r.state,'optimal')
 assert.equal(r.plan.area,596)
 assert.ok(r.plan.cost<=8000&&r.plan.water<=900)
})
