import SunCalc from 'suncalc'
import {roadLookup} from './street-geometry.js'
import sitingMask from '../data/carlton-planting-mask.json' with {type:'json'}

const mappedHardscape=new Set(sitingMask.blocked)

export const profiles = [
  {name:'Compact', radius:3, height:5, cost:480, water:70},
  {name:'Medium', radius:4.5, height:7, cost:750, water:110},
  {name:'Broad', radius:6, height:9, cost:1100, water:155},
]
export const plot=[[-43,-73],[43,-73],[43,27],[-43,27]]
export const cell=2
export function inside([x,y],ring){
 let yes=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i], [c,d]=ring[j]
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a) yes=!yes
 }
 return yes
}
export const inPoly=(p,rings)=>inside(p,rings[0])&&!rings.slice(1).some(r=>inside(p,r))
export function sunAt(origin, date, hour){
 const [lon,lat]=origin
 // Use a fixed Australian Eastern Standard Time clock (UTC+10), not device local time.
 const t=new Date(date+'T00:00:00Z')
 t.setUTCMinutes(Math.round(hour*60)-600)
 const s=SunCalc.getPosition(t,lat,lon)
 const altitude=s.altitude, azimuth=(s.azimuth+Math.PI*3)%(2*Math.PI)
 return {altitude,azimuth,dx:-Math.sin(azimuth),dz:Math.cos(azimuth),time:t.toISOString()}
}
export function shadowOffset(height,sun){
 if(!(sun.altitude>0)) return null
 const len=height/Math.tan(sun.altitude)
 return [sun.dx*len,sun.dz*len]
}
const polygonAABB=r=>r.reduce(([a,b,c,d],[x,z])=>[Math.min(a,x),Math.min(b,z),Math.max(c,x),Math.max(d,z)],[Infinity,Infinity,-Infinity,-Infinity])
const within=([x,z],[a,b,c,d])=>x>=a&&x<=c&&z>=b&&z<=d
function extrusionShadows(buildings,sun){
 return buildings.map(b=>{
  const [sx,sz]=shadowOffset(b.h+(b.y||0),sun)
  const [a,bz,c,d]=polygonAABB(b.rings[0])
  return {bbox:[a+Math.min(0,sx),bz+Math.min(0,sz),c+Math.max(0,sx),d+Math.max(0,sz)],mask:(p)=>{
   if(inPoly(p,b.rings)||inPoly([p[0]-sx,p[1]-sz],b.rings))return true
   // Any ray intersection with a shell edge before the top of this vertical extrusion.
   for(const ring of b.rings)for(let i=1;i<ring.length;i++){
    const [ax,az]=ring[i-1], [bx,bz]=ring[i]
    const ex=bx-ax,ez=bz-az, den=ez*sx-ex*sz
    if(Math.abs(den)<1e-10)continue
    const kx=p[0]-ax,kz=p[1]-az
    const t=(kx*ez-kz*ex)/den, u=(sx*kz-sz*kx)/den
    if(t>=0&&t<=1&&u>=0&&u<=1)return true
   }
   return false
  }}
 })
}
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export function buildStudy(data,sun,receives=null){
 const buildings=data.buildings.map(b=>({...b,bbox:polygonAABB(b.rings[0])}))
 const roads=data.roads.map(b=>({...b,bbox:polygonAABB(b.rings[0])}))
 const canopy=data.canopy.map(b=>({...b,bbox:polygonAABB(b.rings[0])}))
 const onLayer=(p,arr)=>arr.some(b=>within(p,b.bbox)&&inPoly(p,b.rings))
 if(sun.altitude<=0) return {points:[],shaded:[],candidates:[],noSun:true}
 const matchesMask=sitingMask.origin.every((n,i)=>n===data.origin?.[i])
 const shadows=extrusionShadows(buildings,sun)
 const historicalOffset=shadowOffset(6,sun)
 const points=[], shaded=[], candidates=[]
 for(let z=-72;z<27;z+=cell) for(let x=-42;x<43;x+=cell){
  const p=[x,z]
  if(onLayer(p,buildings))continue
  const inRoad=onLayer(p,roads)
  if(receives?receives(x,z):!inRoad){
   points.push(p)
   const old=[x-historicalOffset[0],z-historicalOffset[1]]
   shaded.push(onLayer(old,canopy)||shadows.some(b=>within(p,b.bbox)&&b.mask(p)))
  }
  if(!inRoad&&(x+42)%8===0&&(z+72)%8===0&&(!matchesMask||!mappedHardscape.has(p.join(',')))&&!onLayer(p,canopy)&&data.trees.every(t=>distance(t.p,p)>=4)
    && [[4,0],[-4,0],[0,4],[0,-4]].every(([u,v])=>inside([x+u,z+v],plot)&&!onLayer([x+u,z+v],buildings)&&!onLayer([x+u,z+v],roads))) candidates.push(p)
 }
 return {points,shaded,candidates,noSun:false}
}
export function makeOptions(study,sun){
 const positions=study.points.map((p,i)=>study.shaded[i]?null:p)
 return study.candidates.flatMap((p,i)=>profiles.map((profile,k)=>{
  const [x,z]=shadowOffset(profile.height,sun)
  const c=[p[0]+x,p[1]+z], r2=profile.radius**2
  const covers=[]
  positions.forEach((q,j)=>{if(q&&(q[0]-c[0])**2+(q[1]-c[1])**2<=r2)covers.push(j)})
  return {p,i,k,profile,c,covers}
 }))
}
export function plan(options,{budget,water,mode='optimized',weights=null,uniformProfile=1}){
 if(!Number.isFinite(budget)||!Number.isFinite(water)||budget<0||water<0)throw RangeError('Invalid constraints')
 const picks=[], covered=new Set()
 let cost=0, demand=0
 const available=o=>o.profile.cost+cost<=budget&&o.profile.water+demand<=water&&picks.every(q=>q.i!==o.i&&distance(q.p,o.p)>=Math.max(8,(q.profile.radius+o.profile.radius)*0.85))
 while(true){
  let selected=null,best=-Infinity
  for(const o of options){
   if(!available(o))continue
   if(mode==='baseline'&&o.k!==uniformProfile)continue
   // Uniform reference: place Medium trees as far apart as possible,
   // starting nearest the plot centre. This ignores marginal shade.
   const score=mode==='baseline'
    ? (picks.length?Math.min(...picks.map(q=>distance(q.p,o.p))):-distance(o.p,[0,-23]))
    : o.covers.reduce((s,i)=>s+(covered.has(i)?0:(weights?.[i]??1)),0)/Math.sqrt(o.profile.cost*o.profile.water)
   if((mode==='baseline'||score>0)&&score>best){selected=o;best=score}
  }
  if(!selected)break
  picks.push(selected); cost+=selected.profile.cost; demand+=selected.profile.water
  selected.covers.forEach(i=>covered.add(i))
 }
 return {picks,covered,cost,water:demand,area:covered.size*cell*cell}
}

// Compare the strategies under identical resource caps; keep a same-profile
// comparator so changes in tree size are not mistaken for placement gains.
export function compareShadePlans(options,{budget,water}){
 const caps={budget,water}
 return {
  baseline:plan(options,{...caps,mode:'baseline'}),
  optimized:plan(options,caps),
  sameProfile:plan(options.filter(o=>o.k===1),caps)
 }
}


// Receiver and planting masks are intentionally independent. A footway can
// receive shade even inside a road reserve, but cannot be a planting centre.
export function pedestrianComparison(data,sun,caps,roads){
 const footway=roads?.surfaces?.footway
 if(!footway?.length||!roads.origin?.every((v,i)=>v===data.origin?.[i]))return {state:'unavailable'}
 if(!(sun.altitude>0))return {state:'no-daylight'}
 const inSurface=roadLookup(roads.surfaces)
 const study=buildStudy(data,sun,(x,z)=>inSurface('footway',x,z)&&!inSurface('carriageway',x,z)&&!inSurface('tram',x,z))
 if(!study.points.length)return {state:'no-samples'}
 const {baseline:uniform,optimized:greedy,sameProfile}=compareShadePlans(makeOptions(study,sun),caps)
 const optimized=[uniform,sameProfile,greedy].reduce((a,b)=>b.area>a.area||(b.area===a.area&&(b.cost<a.cost||(b.cost===a.cost&&b.water<a.water)))?b:a)
 return {state:'ready',uniform,sameProfile,optimized,samples:study.points.length,existing:study.shaded.filter(Boolean).length}
}

// Counterfactuals for one fixed layout. Stress factors are explicit policy
// probes, not distributions, calibration, or the SOLWEIG thermal calculation.
export function fixedLayoutStress(study,sun,picks,caps){
 if(!picks.length||!(sun.altitude>0))return null
 const circles=picks.map(([x,z,k])=>{
  const profile=profiles[k]
  const [dx,dz]=shadowOffset(profile.height,sun)
  return {x:x+dx,z:z+dz,profile}
 })
 const cost=circles.reduce((sum,{profile})=>sum+profile.cost,0)
 const water=circles.reduce((sum,{profile})=>sum+profile.water,0)
 const area=scale=>study.points.reduce((sum,[x,z],i)=>sum+(!study.shaded[i]&&circles.some(c=>(x-c.x)**2+(z-c.z)**2<=(c.profile.radius*scale)**2)?cell**2:0),0)
 const standard=area(1),tight=area(.8)
 const value=(area,cost,water)=>({area,cost,water,fits:cost<=caps.budget&&water<=caps.water})
 const raisedCost=Math.ceil(cost*6/5),raisedWater=Math.ceil(water*6/5)
 return {base:value(standard,cost,water),smallerCrown:value(tight,cost,water),
  higherCost:value(standard,raisedCost,water),higherWater:value(standard,cost,raisedWater),
  combined:value(tight,raisedCost,raisedWater)}
}
