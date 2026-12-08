import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {test} from 'node:test'
import {buildStudy,inPoly,sunAt} from '../src/model.js'

const data=JSON.parse(gunzipSync(readFileSync(new URL('../data/carlton.json.gz',import.meta.url))))
const read=f=>JSON.parse(readFileSync(new URL('../'+f,import.meta.url)))
const roads=read('data/carlton-road-surfaces.json').surfaces
const paths=[...read('eco/footpaths.json').polygons,...Object.values(roads).flat()]
test('planting centres avoid municipal paved surfaces and a one metre screening margin',()=>{
 const study=buildStudy(data,sunAt(data.origin,'2026-01-21',14.5))
 const distances=(p,r)=>r.flatMap(ring=>ring.slice(1).map(([x,z],i)=>{
  const [a,b]=ring[i], u=x-a,v=z-b
  const t=Math.max(0,Math.min(1,((p[0]-a)*u+(p[1]-b)*v)/(u*u+v*v||1)))
  return Math.hypot(p[0]-a-t*u,p[1]-b-t*v)
 }))
 assert.ok(study.candidates.length>0)
 for(const p of study.candidates){
  assert.ok(!paths.some(r=>inPoly(p,r)||distances(p,r).some(d=>d<=1)),p.join(','))
 }
 assert.deepEqual(study.candidates.map(k=>k.join(',')),read('eco/eligible.json').keys)
})
