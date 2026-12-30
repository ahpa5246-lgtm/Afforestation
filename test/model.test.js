import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {inside,inPoly,sunAt,shadowOffset,buildStudy,makeOptions,plan} from '../src/model.js'
const data=JSON.parse(fs.readFileSync(new URL('../public/data/carlton.json',import.meta.url)))
const rectangle=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d],[a,b]]
test('polygon holes are excluded',()=>{
 const p=[rectangle(0,0,12,12),rectangle(3,3,7,7)]
 assert.equal(inside([0.5,0.5],p[0]),true);assert.equal(inPoly([4,4],p),false);assert.equal(inPoly([13,5],p),false)
})
test('a 10 m vertical object at 45 degrees casts a 10 m shadow',()=>{
 const s=shadowOffset(10,{altitude:Math.PI/4,dx:1,dz:0});assert.ok(Math.abs(s[0]-10)<1e-10);assert.equal(s[1],0)
 assert.equal(shadowOffset(10,{altitude:-0.2,dx:1,dz:0}),null)
})
test('solar clock uses fixed AEST and works across UTC date boundary',()=>{
 assert.equal(sunAt(data.origin,'2026-01-21',6).time,'2026-01-20T20:00:00.000Z')
 assert.ok(sunAt(data.origin,'2026-01-21',14.5).altitude>0)
 const s=sunAt(data.origin,'2026-06-21',20);assert.ok(s.altitude<0);assert.deepEqual(buildStudy(data,s).points,[])
})
test('shadows are swept across the ground and only counted once',()=>{
 const b={rings:[rectangle(-10,-10,0,0)],h:10}
 const s={altitude:Math.PI/4,dx:1,dz:0}
 const a=buildStudy({buildings:[b],roads:[],trees:[],canopy:[]},s)
 const idx=a.points.findIndex(([x,z])=>x===6&&z===-4)
 assert.ok(idx>=0);assert.equal(a.shaded[idx],true)
 assert.equal(a.shaded[a.points.findIndex(([x,z])=>x===14&&z===-4)],false)
})
test('bounded dataset has all four official layers and nonempty overlap',()=>{
 assert.ok(data.buildings.length>500&&data.trees.length>500&&data.roads.length>50&&data.canopy.length>500)
 assert.equal(Object.keys(data.sources).length,4);assert.ok(Object.values(data.sources).every(x=>x.license==='CC BY'))
 assert.ok(data.trees.every(t=>Math.abs(t.p[0])<=281&&Math.abs(t.p[1])<=281))
})
test('comparison uses one candidate set, respects resource caps and is deterministic',()=>{
 const s=sunAt(data.origin,'2026-01-21',14.5), study=buildStudy(data,s), opts=makeOptions(study,s)
 assert.ok(study.candidates.length>10)
 for(const mode of ['optimized','baseline']){
  const constraints={budget:8000,water:900,mode},p=plan(opts,constraints)
  assert.ok(p.cost<=constraints.budget&&p.water<=constraints.water)
  assert.equal(new Set(p.picks.map(x=>x.i)).size,p.picks.length)
  assert.equal(p.area,new Set(p.picks.flatMap(x=>x.covers)).size*4)
  assert.ok(p.area>0);assert.deepEqual(plan(opts,constraints),p)
 }
 assert.deepEqual(plan(opts,{budget:0,water:900}).picks,[])
 assert.deepEqual(plan(opts,{budget:8000,water:0}).picks,[])
 assert.throws(()=>plan(opts,{budget:-1,water:900}),RangeError)
})

test('raised tier casts shadow only between its modeled lower and upper projected faces',()=>{
 const tower={rings:[rectangle(-10,-10,0,0)],h:10,y:20}
 const s={altitude:Math.PI/4,dx:1,dz:0}
 const a=buildStudy({buildings:[tower],roads:[],trees:[],canopy:[]},s)
 const shade=(x,z)=>a.shaded[a.points.findIndex(([px,pz])=>px===x&&pz===z)]
 // The declared extrusion occupies y=20..30 m: at 45°, its shadow is x=10..30 m.
 assert.equal(shade(4,-4),false,'this point is below the raised tier and should remain sunlit')
 assert.equal(shade(14,-4),true)
 assert.equal(shade(28,-4),true)
 assert.equal(shade(34,-4),false)
})
