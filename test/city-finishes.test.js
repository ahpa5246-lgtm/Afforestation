import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {surfaceKit,wallUV,trimDepth} from '../src/city-finishes-spec.js'

test('the three licensed surface pairs ship locally and retain small WebP assets',()=>{
 const kinds=Object.keys(surfaceKit)
 assert.deepEqual(kinds,['asphalt','brick','paving'])
 for(const [kind,spec] of Object.entries(surfaceKit)){
  assert.ok(spec.metres>=1&&spec.metres<=12&&spec.normal>0&&spec.normal<1)
  for(const part of ['color','normal']){
   const buffer=readFileSync(new URL('../public/assets/streetscape/'+kind+'-'+part+'.webp',import.meta.url))
   assert.equal(buffer.toString('ascii',0,4),'RIFF')
   assert.equal(buffer.toString('ascii',8,12),'WEBP')
   assert.ok(buffer.length<40000)
  }
 }
})
test('wall UV uses height and does not collapse on east or north facing walls',()=>{
 assert.notDeepEqual(wallUV([2,0,1],[1,0,0]),wallUV([2,3,1],[1,0,0]))
 assert.notDeepEqual(wallUV([2,0,1],[0,0,1]),wallUV([4,0,1],[0,0,1]))
 assert.notDeepEqual(wallUV([2,0,1],[1,0,0]),wallUV([2,0,4],[1,0,0]))
})
test('only nearby low-rise façades get deeper decorative joinery',()=>{
 assert.ok(trimDepth(true,false)>trimDepth(true,true))
 assert.equal(trimDepth(false,false),0)
})

test('municipal furniture keeps bounded local points and unique inventory IDs',()=>{
 const data=JSON.parse(readFileSync(new URL('../data/carlton-street-furniture.json',import.meta.url)))
 const ids=new Set()
 assert.equal(data.license,'CC BY 4.0')
 assert.deepEqual(data.origin,[144.965761,-37.803148])
 assert.equal(data.features.length,Object.values(data.counts).reduce((a,b)=>a+b))
 assert.ok(data.counts.seat>=35&&data.counts.bin>=25)
 for(const [id,type,x,z] of data.features){
  assert.ok(type in data.counts&&Math.abs(x)<=data.half&&Math.abs(z)<=data.half)
  assert.ok(!ids.has(id));ids.add(id)
 }
})

test('previous gray groups gain distinct architectural finishes without changing brick groups',async()=>{
 const { facadeFinishes,facadeFinishIndex }=await import('../src/city-finishes-spec.js')
 for(const seed of [0,2,3,5,7,8,10,12,13])assert.equal(facadeFinishIndex(seed),seed%5)
 for(const remainder of [1,4]){
  const palette=new Set(Array.from({length:180},(_,i)=>facadeFinishIndex(5*i+remainder)))
  assert.ok(palette.size>=3)
  for(const i of palette){
   const m=facadeFinishes[i]
   assert.ok(['concrete','limestone','render'].includes(m.surface))
   assert.match(m.accent,/^#[0-9a-f]{6}$/)
   assert.notEqual(m.wall,m.roof)
  }
 }
 assert.equal(facadeFinishIndex(1748321023),facadeFinishIndex(1748321023))
})
test('façade relief falls only in the space between floors and is bounded to nearby views',async()=>{
 const { facadeCourses }=await import('../src/city-finishes-spec.js')
 assert.deepEqual(facadeCourses(false,'concrete',14,3.25,1.58),[])
 assert.deepEqual(facadeCourses(true,'brick',14,3.25,1.58),[])
 for(const storey of [3,3.25]){
  const height=16, opening=1.58, bands=facadeCourses(true,'concrete',height,storey,opening)
  assert.ok(bands.length>2&&bands.length<=5)
  for(const [lo,hi,depth] of bands){
   assert.ok(hi<height&&hi>lo&&depth>=.08&&depth<=.23)
   assert.ok((lo-1.04)%storey>opening&&(hi-1.04)%storey<storey)
  }
 }
})
