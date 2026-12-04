import assert from 'node:assert/strict'
import {buildStudy} from '../src/model.js'

/**
 * Independent geometric oracle: for a convex prism, sweep its base to the
 * shifted top footprint. The exact flat-ground shadow is the convex hull of
 * both endpoint sets. This never calls the production shadowOffset, inside,
 * polygon AABB, or segment-intersection implementation.
 */
const signedArea=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
function hull(points) {
 const sorted=[...points].sort((a,b)=>(a[0]-b[0])||(a[1]-b[1]))
 const half=pts=>{
   const r=[]
   for(const p of pts){
     while(r.length>1&&signedArea(r.at(-2),r.at(-1),p)<=0)r.pop()
     r.push(p)
   }
   r.pop()
   return r
 }
 return [...half(sorted),...half(sorted.slice().reverse())]
}
const side=(p,polygon)=>polygon.map((v,i)=>signedArea(v,polygon[(i+1)%polygon.length],p))
const onBoundary=(signs)=>signs.every(s=>s>=-1e-7)&&signs.some(s=>Math.abs(s)<=1e-7)
const strictInterior=(signs)=>signs.every(s=>s>1e-7)
function rotate(rect,theta,centre) {
 return rect.map(([x,y])=>[x*Math.cos(theta)-y*Math.sin(theta)+centre[0],x*Math.sin(theta)+y*Math.cos(theta)+centre[1]])
}
const rect=(a,b)=>[[-a,-b],[a,-b],[a,b],[-a,b]]
const fixtures=[
 [{poly:rotate(rect(8,3.2),.23,[-8,-8]),height:12.4}],
 [{poly:rotate(rect(9.1,5),.72,[-11,-18]),height:9.3},{poly:rotate(rect(4.2,7),-.37,[10,-18]),height:18.6}],
 [{poly:rotate(rect(5,9),1.1,[-21,-38]),height:14.8},{poly:rotate(rect(4.2,7),-.51,[4,-12]),height:22},{poly:rotate(rect(7,3),.71,[15,-22]),height:7}],
]
const sunElevations=[7,12.7,27,48,79],orientations=[0,22.5,45,90,137,180,236,270], deg=d=>d*Math.PI/180
let evaluated=0,boundarySkipped=0,shadeSamples=0,sunSamples=0,cases=0
const errors=[]
for(const [f,fixture] of fixtures.entries()){
 for(const orientation of orientations){
  for(const elevation of sunElevations){
   const shadowDirection=deg(orientation), altitude=deg(elevation)
   const dx=Math.cos(shadowDirection),dz=Math.sin(shadowDirection)
   const polygons=fixture.map(({poly,height})=>{
     const distance=height*Math.cos(altitude)/Math.sin(altitude)
     return hull([...poly,...poly.map(([x,z])=>[x+dx*distance,z+dz*distance])])
   })
   const inputs={trees:[],roads:[],canopy:[],buildings:fixture.map(({poly,height})=>({rings:[[...poly,poly[0]]],h:height}))}
   const actual=buildStudy(inputs,{altitude,dx,dz})
   cases++
   actual.points.forEach((p,j)=>{
     const signs=polygons.map(poly=>side(p,poly))
     if(signs.some(onBoundary)){boundarySkipped++;return}
     const expected=signs.some(strictInterior)
     evaluated++
     if(expected)shadeSamples++;else sunSamples++
     if(expected!==actual.shaded[j]&&errors.length<15)errors.push({fixture:f,orientation,elevation,p,expected,got:actual.shaded[j]})
   })
  }
 }
}
assert.deepEqual(errors,[])
const night=buildStudy({trees:[],roads:[],canopy:[],buildings:[]},{altitude:0,dx:1,dz:0})
assert.equal(night.noSun,true)
assert.equal(night.points.length,0)
console.log(JSON.stringify({
 scope:'Independent flat-ground convex-prism shadow oracle against the production 2 m grid. No foliage, terrain or field result.',
 geometryFixtures:fixtures.length,directions:orientations.length,elevations:sunElevations.length,scenarios:cases,
 nonBoundaryChecks:evaluated,expectedShadedChecks:shadeSamples,expectedUnshadedChecks:sunSamples,
 boundarySkipped,mismatches:errors.length,nightReturnsEmpty:true,
},null,2))
