import {test} from 'node:test'
import assert from 'node:assert/strict'
import {birdPose, windAt, grassLayout, motionMode, pointInSurface, emberPose, windTracer} from '../src/scene-motion.js'
import {readFileSync} from 'node:fs'
const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)))
test('wind gusts are smooth, bounded, spatially coherent and anchored by a separate blade profile',()=>{
 const a=windAt(10,0,-20),b=windAt(10.01,0,-20),c=windAt(10,14,-38)
 assert.ok(a>=.1&&a<=1)
 assert.ok(Math.abs(a-b)<.01)
 assert.notEqual(a,c)
 assert.equal(a,windAt(10,0,-20))
})
test('all three birds follow smooth bounded park routes with continuous articulated wingbeats',()=>{
 for(let i=0;i<3;i++)for(let t=0;t<75;t+=.11){
  const a=birdPose(t,i),b=birdPose(t+.01,i)
  assert.ok(Math.abs(a.x)<38&&a.z>-69&&a.z<22&&a.y>3&&a.y<11)
  assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.18)
  assert.ok(Math.abs(a.flap-b.flap)<.3)
 }
})
test('grass stays in the square outside municipal paving and road polygons',()=>{
 const paths=read('../eco/footpaths.json').polygons, roads=read('../data/carlton-road-surfaces.json').surfaces
 const exclusions=[...paths,...Object.entries(roads).filter(([key])=>key!=='medianGravel').flatMap(([,v])=>v)]
 const blades=grassLayout(exclusions)
 assert.ok(blades.length>4000&&blades.length<=20000)
 for(const {x,z,h} of blades){
  assert.ok(x>-43&&x<43&&z>-73&&z<27&&h>=.05&&h<=.27)
  assert.ok(!exclusions.some(r=>pointInSurface(x,z,r)))
 }
})
test('motion respects the view, analytical overlay, active tab and explicit switch',()=>{
 const base={architecture:true,active:true,holographic:false,analytical:false,camera:'street',enabled:true}
 assert.equal(motionMode(base),'animated')
 assert.equal(motionMode({...base,enabled:false}),'still')
 for(const flags of [{architecture:false},{active:false},{holographic:true},{analytical:true},{camera:'top'}])
  assert.equal(motionMode({...base,...flags}),'off')
})

test('default Orbit supports scenic effects but the engineering map stays static',()=>{
 const base={architecture:true,active:true,holographic:false,analytical:false,camera:'orbit',enabled:true}
 assert.equal(motionMode(base),'animated')
 assert.equal(motionMode({...base,camera:'top'}),'off')
 assert.equal(motionMode({...base,enabled:false}),'still')
})
test('showcase wings clear the trees and sparks drift and fade without leaving the study area',()=>{
 for(let i=0;i<3;i++)for(let t=0;t<=20;t+=.075){
  const p=birdPose(t,i,true)
  assert.ok(Math.abs(p.x)<42&&p.z>-65&&p.z<25&&p.y>13&&p.y<25)
  const fresh=emberPose(t,0,i,2,true),old=emberPose(t,1.05,i,2,true)
  assert.ok(fresh.alpha>old.alpha)
  assert.ok(old.y>8&&Math.abs(old.x)<60)
 }
})
test('wind ribbons and loose blades move downwind continuously and fade at wrap',()=>{
 for(let i=0;i<30;i++){
  const p=windTracer(4,i,'ribbon'),q=windTracer(4.01,i,'ribbon')
  if(p.alpha>.4&&q.alpha>.4){assert.ok(q.x>p.x);assert.ok(q.z<p.z)}
  assert.ok(p.alpha>=0&&p.alpha<=1&&p.y>0)
  const leaf=windTracer(4,i,'leaf')
  assert.ok(leaf.y>=.4&&leaf.y<4.5)
 }
})
