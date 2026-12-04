import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {assertSnapshot} from '../src/snapshot.js'
import {buildStudy, cell, makeOptions, plan, profiles, sunAt} from '../src/model.js'
import {getMeshProfile, toLonLat} from '../src/photomesh.js'

const archived=gunzipSync(fs.readFileSync(new URL('../data/carlton.json.gz',import.meta.url)))
const expected=fs.readFileSync(new URL('../data/carlton.sha256',import.meta.url),'utf8').trim()
const data=JSON.parse(archived.toString('utf8'))

test('archive agrees with pinned SHA-256 and current snapshot contract',()=>{
 assert.equal(createHash('sha256').update(archived).digest('hex'),expected)
 assert.equal(assertSnapshot(data),data)
 assert.equal({trees:data.trees.length}.trees,685)
})

test('snapshot rejects missing and corrupted inputs rather than planning from them',()=>{
 const corruptions=[
  [d=>d.origin[1]=95,/origin/],
  [d=>d.accessed='2026-02-30',/date/],
  [d=>d.roads=[],/roads missing/],
  [d=>d.sources.canopy.url='https://example.com/changed',/provenance/],
  [d=>d.trees[1].id=d.trees[0].id,/duplicate tree/],
  [d=>d.trees.pop(),/count mismatch/],
  [d=>d.buildings[0].h=0,/height/],
  [d=>d.buildings[0].rings[0].pop(),/open polygon/],
  [d=>d.canopy[0].rings[0][0][0]=Infinity,/coordinates/],
 ]
 for(const [corrupt,expected] of corruptions){
  const modified=structuredClone(data);corrupt(modified)
  assert.throws(()=>assertSnapshot(modified),expected)
 }
})

test('photo quality does not change geographic coordinates',()=>{
 assert.ok(getMeshProfile('detail').maximumScreenSpaceError<getMeshProfile('balanced').maximumScreenSpaceError)
 assert.equal(getMeshProfile('bad option'),getMeshProfile('balanced'))
 const [lon,lat]=data.origin
 const [a,b]=toLonLat(data.origin,[0,0]);assert.deepEqual([a,b],[lon,lat])
 const [east,south]=toLonLat(data.origin,[25,25]);assert.ok(east>lon&&south<lat)
})

test('48 real snapshot policy combinations obey budgets, spacing and unique additional shade',()=>{
 let executed=0
 for(const date of ['2026-01-21','2026-04-21','2026-07-21']){
  for(const hour of [9,12,15,20]){
   const sun=sunAt(data.origin,date,hour),study=buildStudy(data,sun),opts=makeOptions(study,sun)
   for(const [budget,water] of [[0,900],[8000,0],[4000,400],[8000,900]]){
    const limits={budget,water};executed++
    for(const mode of ['baseline','optimized']){
     const result=plan(opts,{...limits,mode})
     const covered=new Set()
     let cost=0,demand=0
     result.picks.forEach((p,i)=>{
      cost+=p.profile.cost;demand+=p.profile.water
      assert.deepEqual(p.p,study.candidates[p.i])
      if(mode==='baseline')assert.equal(p.profile,profiles[1])
      for(const q of result.picks.slice(0,i)){
       assert.notEqual(p.i,q.i)
       assert.ok(Math.hypot(p.p[0]-q.p[0],p.p[1]-q.p[1])>=Math.max(8,.85*(p.profile.radius+q.profile.radius)))
      }
      for(const k of p.covers){
       assert.equal(study.shaded[k],false)
       const q=study.points[k]
       assert.ok(Math.hypot(q[0]-p.c[0],q[1]-p.c[1])<=p.profile.radius+1e-9)
       covered.add(k)
      }
     })
     assert.ok(cost<=budget&&demand<=water)
     assert.deepEqual([result.cost,result.water,result.area],[cost,demand,covered.size*cell*cell])
     assert.deepEqual(result.covered,covered)
     if(study.noSun||!budget||!water)assert.equal(result.picks.length,0)
    }
   }
  }
 }
 assert.equal(executed,48)
})
