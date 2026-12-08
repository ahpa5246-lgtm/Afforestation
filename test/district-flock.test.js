import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from "node:fs"
import {createDistrictFlock,districtFlights,makeRoofIndex,flockSize} from '../src/district-flock.js'

test('35 small birds inhabit separate neighborhood flocks and continuously turn through the city',()=>{
 const sim=createDistrictFlock(makeRoofIndex([]))
 const routes=districtFlights.length
 assert.equal(flockSize,35)
 assert.equal(routes,5)
 let min=Infinity,maxTravel=0
 const start=sim.advance(0).map(p=>({...p}))
 for(let time=0;time<65;time+=1/8){
  const poses=sim.advance(time)
  assert.equal(poses.length,35)
  for(const p of poses){
   assert.ok(Number.isFinite(p.y+p.yaw+p.bank)&&Math.abs(p.x)<220&&Math.abs(p.z)<220)
   assert.ok(Math.hypot(p.vx,p.vz)<=18.001)
   maxTravel=Math.max(maxTravel,Math.hypot(p.x-start[p.id].x,p.z-start[p.id].z))
   for(const q of poses)if(p.id<q.id&&p.flock===q.flock)min=Math.min(min,Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z))
  }
 }
 assert.ok(min>1.0,`Nearest distance: ${min}`)
 assert.ok(maxTravel>70)
 for(const [sx,sz] of [[1,1],[-1,1],[1,-1],[-1,-1]])
  assert.ok(start.some(p=>sx*p.x>65&&sz*p.z>65))
})
test('roof search includes building elevation and the flock clears real footprints and spatial bounds',()=>{
 const roof=makeRoofIndex([{y:10,h:23,rings:[[[60,85],[75,85],[75,140],[60,140],[60,85]]]}])
 assert.equal(roof.height(65,90),33.3)
 assert.equal(roof.height(1,2),0)
 const sim=createDistrictFlock(roof)
 for(let t=0;t<90;t+=.17)for(const p of sim.advance(t))assert.ok(p.y>=roof.height(p.x,p.z)+4.5-1e-8)
})
test('ember history samples the former path rather than a separate decorative loop',()=>{
 const sim=createDistrictFlock(makeRoofIndex([]))
 const start={...sim.advance(0)[0]}
 sim.advance(.75)
 const old=sim.history(0,.50)
 assert.ok(old&&Math.hypot(old.x-start.x,old.z-start.z)<8)
 assert.notEqual(old.x,sim.history(0,0).x)
})

test('flocks maintain roof separation and smooth height over the actual Carlton mesh',()=>{
 const city=JSON.parse(readFileSync(new URL('../public/data/carlton-architecture.json',import.meta.url)))
 const roof=makeRoofIndex(city.buildings),sim=createDistrictFlock(roof)
 let previous=sim.advance(0),climbs=0
 for(let k=1;k<=3600;k++){
  const poses=sim.advance(k/30)
  for(const p of poses){
   assert.ok(p.y>=roof.height(p.x,p.z)+4.5-1e-8)
   climbs=Math.max(climbs,Math.abs(p.y-previous[p.id].y))
  }
  previous=poses
 }
 assert.ok(climbs<.62,`Maximum discrete climb: ${climbs} m`)
})
