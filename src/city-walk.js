// Render-only navigation over mapped building footprints; not pedestrian routing data.
const cellSize=12, clearance=.58, cityLimit=275, step=2.2
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const key=(x,z)=>x+','+z
export const isWalkDrag=(dx,dy,touch=false)=>dx*dx+dy*dy>(touch?9:6)**2
export function walkingDelta(side,front,[fx,fz]){
 const n=Math.hypot(fx,fz)||1
 return [(fx*front-fz*side)/n,(fz*front+fx*side)/n]
}
function inRing([x,z],ring){
 let inside=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [ax,az]=ring[j],[bx,bz]=ring[i]
  if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside
 }
 return inside
}
function atEdge([x,z],ring){
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [ax,az]=ring[j],[bx,bz]=ring[i],dx=bx-ax,dz=bz-az,q=dx*dx+dz*dz
  const u=q?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/q)):0
  if((x-ax-u*dx)**2+(z-az-u*dz)**2<clearance**2)return true
 }
 return false
}
export function buildWalkSpace(buildings){
 const buckets=new Map()
 for(const {y,h,rings} of buildings){
  if(y>2||y+h<.35||!rings?.[0]?.length)continue
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
  for(const [x,z] of rings[0]){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)}
  for(let x=Math.floor((x0-clearance)/cellSize);x<=Math.floor((x1+clearance)/cellSize);x++)
   for(let z=Math.floor((z0-clearance)/cellSize);z<=Math.floor((z1+clearance)/cellSize);z++){
    const k=key(x,z)
    if(!buckets.has(k))buckets.set(k,[])
    buckets.get(k).push(rings)
   }
 }
 function open(p){
  const [x,z]=p
  if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>cityLimit||Math.abs(z)>cityLimit)return false
  return !(buckets.get(key(Math.floor(x/cellSize),Math.floor(z/cellSize)))||[]).some(([shell,...holes])=>
   atEdge(p,shell)||holes.some(r=>atEdge(p,r))||(inRing(p,shell)&&!holes.some(r=>inRing(p,r))))
 }
 function line(a,b){
  const n=Math.max(1,Math.ceil(dist(a,b)/.28))
  for(let i=0;i<=n;i++)if(!open([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]))return false
  return true
 }
 function nearest(p){
  if(open(p))return p
  for(let r=.8;r<=7;r+=.8)for(let i=0;i<16;i++){
   const a=i*Math.PI/8,q=[p[0]+r*Math.cos(a),p[1]+r*Math.sin(a)]
   if(open(q))return q
  }
  return null
 }
 const neighbors=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]
 function route(start,end){
  if(!open(start)||!open(end))return null
  if(line(start,end))return [end]
  const fringe=[], visited=new Map()
  function queue(node){let a=0,b=fringe.length;while(a<b){const m=(a+b)>>1;if(fringe[m].score>node.score)a=m+1;else b=m}fringe.splice(a,0,node)}
  const x0=Math.round(start[0]/step),z0=Math.round(start[1]/step)
  for(let x=x0-1;x<=x0+1;x++)for(let z=z0-1;z<=z0+1;z++){
   const p=[x*step,z*step],cost=dist(start,p)
   if(line(start,p)){queue({x,z,p,cost,score:cost+dist(p,end),previous:null});visited.set(key(x,z),cost)}
  }
  let tries=0
  while(fringe.length&&tries++<3600){
   const node=fringe.pop()
   if(node.cost>visited.get(key(node.x,node.z)))continue
   if(dist(node.p,end)<=step*2.3&&line(node.p,end)){
    const trail=[end]
    for(let n=node;n;n=n.previous)trail.push(n.p)
    trail.reverse()
    const simplified=[]
    for(let i=0;i<trail.length;){
     const from=simplified.at(-1)||start
     let j=trail.length-1
     while(j>i&&!line(from,trail[j]))j--
     simplified.push(trail[j]);i=j+1
    }
    return simplified
   }
   for(const [dx,dz] of neighbors){
    const x=node.x+dx,z=node.z+dz,k=key(x,z),p=[x*step,z*step],cost=node.cost+dist(node.p,p)
    if(cost>=(visited.get(k)??Infinity)||!line(node.p,p))continue
    visited.set(k,cost);queue({x,z,p,cost,score:cost+dist(p,end),previous:node})
   }
  }
  return null
 }
 return {open,line,nearest,route}
}

// Grab the scene: a downwards pull brings distant ground toward the viewer.
export const streetDrag=(dx,dy,heading,invert=false)=>walkingDelta(dx*.046,(invert?-1:1)*dy*.058,heading)
export function lookAngles(yaw,pitch,dx,dy){
 return {yaw:yaw+dx*.004,pitch:Math.max(-.65,Math.min(.67,pitch-dy*.004))}
}
export function scrollLook({deltaX=0,deltaY=0,deltaMode=0,ctrlKey=false,shiftKey=false}){
 if(ctrlKey||!Number.isFinite(deltaX)||!Number.isFinite(deltaY))return null
 if(shiftKey)return (deltaX||deltaY)*(deltaMode===1?15:1)||null
 return deltaMode===0&&Math.abs(deltaX)>.1&&Math.abs(deltaX)>=Math.abs(deltaY)*.65?deltaX:null
}
export function touchPair(points){
 const [a,b]=points
 return a&&b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(a.x-b.x,a.y-b.y)}:null
}
