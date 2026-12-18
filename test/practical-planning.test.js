import test from 'node:test'
import assert from 'node:assert/strict'
import roadData from '../data/carlton-road-surfaces.json' with {type:'json'}
import {pedestrianComparison, cell} from '../src/model.js'
import {decisionPolicy, planReadiness, speciesSchedule} from '../src/planting-brief.js'
const sun={altitude:Math.PI/4,dx:1,dz:0}
const square=(x,z,r)=>[[[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r],[x-r,z-r]]]
test('pedestrian targets can be inside a road reserve, planting sites cannot',()=>{
 const origin=roadData.origin, footway=square(5,-55,3.9)
 const data={origin,roads:[{rings:square(5,-55,5)}],trees:[],buildings:[],canopy:[]}
 const surfaces={origin,surfaces:{footway:[footway],carriageway:[square(5,-55,.9)]}}
 const r=pedestrianComparison(data,sun,{budget:3000,water:500},surfaces)
 assert.equal(r.state,'ready')
 assert.equal(r.samples,16)
 assert.ok(r.optimized.area>0)
 assert.ok(r.optimized.area>=r.uniform.area)
 assert.ok(r.optimized.picks.every(({p})=>Math.abs(p[0]-5)>=5||Math.abs(p[1]+55)>=5))
 assert.equal(r.optimized.area,r.optimized.covered.size*cell**2)
 assert.equal(pedestrianComparison(data,sun,{budget:3000,water:0},surfaces).optimized.area,0)
 assert.equal(pedestrianComparison(data,sun,{budget:3000,water:500},{...surfaces,origin:[0,0]}).state,'unavailable')
})
test('readiness does not confuse resource headroom with approval or model improvement',()=>{
 assert.deepEqual(planReadiness({picks:[],cost:0,water:0},{budget:2,water:500},[{profile:{cost:480,water:70}}]),{status:'no-affordable-option',cashLeft:2,waterLeft:500})
 assert.equal(planReadiness({picks:[],cost:0,water:0},{budget:8000,water:500},[{profile:{cost:480,water:70}}]).status,'no-layout-selected')
 assert.equal(planReadiness({picks:[{}],cost:480,water:70},{budget:8000,water:500},[]).status,'modeled-only')
 assert.equal(planReadiness({picks:[{}],cost:480,water:70},{budget:100,water:500},[]).status,'over-limit')
 assert.ok(decisionPolicy('humidity','mixed','nursery').blocked)
 const site=speciesSchedule([[0,0,0]],roadData.origin).sites[0]
 assert.equal(site.matchBasis,'illustrative-profile-only')
 assert.equal(site.siteVerified,false)
})
