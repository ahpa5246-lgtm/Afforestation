import test from 'node:test'
import assert from 'node:assert/strict'
import * as d from '../src/planting-diagnostics.js'
import {profiles} from '../src/model.js'

test('leave-one-out counts only exclusive modeled shade and explains zero overlap',()=>{
 const study={points:[[0,0],[2,0],[4,0],[6,0],[8,0]],shaded:[true,false,false,false,false]}
 const sun={dx:0,dz:0,altitude:Math.PI/4}
 assert.deepEqual(d.exclusiveShade(study,sun,[[2,0,0],[6,0,0]]),[4,8])
 assert.deepEqual(d.exclusiveShade(study,sun,[[2,0,0],[2,0,0]]),[0,0])
})

test('stressed replan screens both caps and retains original spacing',()=>{
 const study={points:[[0,0],[8,0],[16,0]],shaded:[false,false,false]}
 const options=[0,8,16].map((x,i)=>({p:[x,0],i,k:2,profile:profiles[2],c:[x,0],covers:[i]}))
 const r=d.geometricSensitivity(study,options,{budget:2500,water:320})
 assert.equal(r.base.picks.length,2)
 assert.equal(r.replanned.picks.length,1)
 assert.equal(r.replanned.water,186)
 assert.ok(r.replanned.cost<=2500)
 assert.equal(r.changed,true)
 assert.deepEqual(d.geometricSensitivity(study,options,{budget:2,water:0}).replanned.picks,[])
})

test('regional soil evidence is never represented as a reading at a candidate',()=>{
 const soil=d.contextAt([0,0])
 assert.equal(soil.siteVerified,false)
 assert.ok(['mapped-historical','outside-historic-map','ambiguous'].includes(soil.basis))
 assert.equal(soil.nearbySample.name,'Argyle 4')
 assert.equal(soil.nearbySample.depths[0],'Loam')
 assert.equal(soil.nearbySample.distanceM,9)
 assert.equal(d.contextAt([90000,90000]).basis,'outside-historic-map')
})

test('inventory inspection shows missing diameter and never estimates health',()=>{
 const trees=[{id:'42',species:'Eucalyptus sideroxylon',dbh:24,p:[2,3]},{id:'43',species:'Eucalyptus leucoxylon',dbh:null,p:[4,5]}]
 const [one]=d.inventoryMatches(trees,'42')
 assert.equal(one.dbhCm,24)
 assert.equal(one.health,null)
 assert.equal(one.isScan,false)
 const [two]=d.inventoryMatches(trees,'leucoxylon')
 assert.equal(two.dbhCm,null)
 assert.deepEqual(d.inventoryMatches(trees,'unlisted'),[])
})
