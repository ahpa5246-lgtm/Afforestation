import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as brief from '../src/planting-brief.js'
import * as model from '../src/model.js'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../data/carlton.json.gz',import.meta.url))))
const sun={altitude:Math.PI/4,dx:0,dz:0}
const study={points:[[0,0],[2.7,0],[3.5,0],[0,1]],shaded:[false,false,false,true]}
const picks=[[0,0,0],[0.2,0,0]]

test('real taxon join distinguishes absence from unknown and excludes variant names',()=>{
 const checked=brief.speciesSchedule([[0,0,0],[8,0,1],[16,0,2]],city.origin,city.trees).groups
 assert.deepEqual(checked.map(g=>g.snapshotCount),[0,1,5])
 assert.ok(checked.every(g=>g.austraits.rows.length && g.austraits.release==='7.0.0'))
 assert.deepEqual(checked[0].austraits.rows.map(r=>r.value),[4,10])
 assert.deepEqual(checked[1].austraits.rows.map(r=>r.value),[25])
 assert.deepEqual(checked[2].austraits.rows.map(r=>r.value),[35])
 assert.ok(checked.every(g=>g.austraits.establishmentWater===null && g.austraits.crownWidth===null && g.austraits.growthRate===null))
 assert.ok(checked.every(g=>g.austraits.rows.every(r=>r.unit==='m' && r.lifeStage==='adult' && r.entityType==='species')))
 assert.equal(brief.speciesSchedule([[0,0,0]],city.origin).groups[0].snapshotCount,null)
 assert.equal(checked[0].matchBasis,'illustrative-profile-only')
})

test('stress check uses a fixed layout, counts only new shade once and never rounds an overrun away',()=>{
 assert.equal(typeof model.fixedLayoutStress,'function')
 const r=model.fixedLayoutStress(study,sun,picks,{budget:1151,water:167})
 assert.deepEqual(r.base,{area:8,cost:960,water:140,fits:true})
 assert.deepEqual(r.smallerCrown,{area:4,cost:960,water:140,fits:true})
 assert.deepEqual(r.higherCost,{area:8,cost:1152,water:140,fits:false})
 assert.deepEqual(r.higherWater,{area:8,cost:960,water:168,fits:false})
 assert.deepEqual(r.combined,{area:4,cost:1152,water:168,fits:false})
 assert.equal(model.fixedLayoutStress(study,sun,[],{budget:2,water:0}),null)
})

test('inventory reviews every municipal row, but does not invent health or a diameter',()=>{
 assert.equal(typeof brief.inventoryEvidence,'function')
 const r=brief.inventoryEvidence(city.trees)
 assert.deepEqual({total:r.total,named:r.named,dbh:r.measuredDbh,unknownHealth:r.healthUnknown},
  {total:685,named:685,dbh:524,unknownHealth:685})
 assert.equal(r.species.reduce((n,s)=>n+s.count,0),685)
 assert.equal(r.species.find(s=>s.name==='Eucalyptus sideroxylon').count,5)
})
