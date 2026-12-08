import test from 'node:test'
import assert from 'node:assert/strict'
import {decisionPolicy, speciesSchedule, airEvidence, climateEvidence} from '../src/planting-brief.js'

test('dry-site brief uses low-water strategy and restricts the canopy candidates',()=>{
 assert.deepEqual(decisionPolicy('drought','mixed','nursery'),{focus:'water',profile:'0',blocked:null})
 assert.equal(decisionPolicy('water','mixed','nursery').profile,'mixed')
 assert.equal(decisionPolicy('heat','2','nursery').focus,'heat')
})
test('no air-only or direct-seeding plan without verified treatment and survival data',()=>{
 assert.ok(decisionPolicy('air','mixed','nursery').blocked)
 assert.ok(decisionPolicy('heat','mixed','seed').blocked)
})
test('actual plan sites carry their own evidence-backed candidate and aggregate counts',()=>{
 const r=speciesSchedule([[-2,4,0],[8,4,1],[20,4,2],[20,22,0]],[144.96,-37.8])
 assert.equal(r.sites.length,4)
 assert.equal(r.groups.reduce((sum,g)=>sum+g.count,0),4)
 assert.equal(r.groups[0].count,2)
 assert.equal(r.sites[0].scientific,'Allocasuarina verticillata')
 assert.ok(r.sites[3].source.startsWith('https://'))
 assert.ok(r.sites[0].lat < -37.8 && r.sites[0].lon < 144.96)
 assert.equal(r.sites[0].stock,'Nursery sapling')
 assert.equal(r.sites[0].siteVerified,false)
})
test('monthly regional reference does not establish dry soil or drought',()=>{
 assert.equal(climateEvidence.heat.peak,42.9)
 assert.equal(climateEvidence.rain.value,107.6)
 assert.equal(climateEvidence.rain.normal,64.4)
 assert.equal(climateEvidence.period,'November 2026')
})
test('missing, old, or unitless sensor records cannot establish pollution severity',()=>{
 assert.equal(airEvidence().status,'No verified reading')
 assert.equal(airEvidence({state:'stale',at:'2026-11-22T00:00:00Z',pm25:7}).status,'Archived sensor')
 assert.equal(airEvidence({state:'recent',at:'2026-12-08T00:00:00Z',pm25:7}).severity,'Not determined')
 assert.equal(airEvidence({state:'recent',at:'2026-12-08T00:00:00Z',pm25:null}).status,'No verified reading')
})
