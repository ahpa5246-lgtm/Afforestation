import RBush from 'rbush'
import {windAt} from './scene-motion.js'

// Display-only dimensions and flight plans in Carlton's local metre grid.
// Group controllers cruise independently; individuals steer rather than following clones.
export const districtFlights=Object.freeze([
 [-127,-107,56,40,.28,1.1], [120,-108,63,40,-.42,3.75],
 [-123,109,58,38,-.24,4.0], [119,110,62,40,.31,.64],
 [1,-13,37,29,-.09,.83]
])
const perFlock=7,dt=1/30,horizon=42,clearance=4.5
export const flockSize=districtFlights.length*perFlock
export const wingsScale=(camera,id)=>{
 const size=camera==='orbit'?5.7:camera==='park'?3.0:1.18
 return size*(.82+(id*17%13)*.028)
}
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const speedLimit=(x,z,n)=>n/Math.max(n,Math.hypot(x,z))
const pick=(n)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)}
export function makeRoofIndex(buildings){
 const index=new RBush(9)
 index.load(buildings.flatMap(({rings,h,y})=>{
  const ring=rings?.[0]
  if(!ring?.length||!Number.isFinite(h))return []
  const x=ring.map(p=>p[0]),z=ring.map(p=>p[1])
  return [{minX:Math.min(...x),maxX:Math.max(...x),minY:Math.min(...z),maxY:Math.max(...z),top:h+(Number(y)||0)+.3}]
 }))
 return {height(x,z,r=0){
  let h=0
  for(const b of index.search({minX:x-r,maxX:x+r,minY:z-r,maxY:z+r}))h=Math.max(h,b.top)
  return h
 },envelope(x,z){
  const r=75;let h=0
  for(const b of index.search({minX:x-r,maxX:x+r,minY:z-r,maxY:z+r})){
   const dx=Math.max(b.minX-x,0,x-b.maxX),dz=Math.max(b.minY-z,0,z-b.maxY)
   h=Math.max(h,b.top-.38*Math.hypot(dx,dz))
  }
  return h
 }}
}
function leader(f,time){
 const [cx,cz,rx,rz,rot,phase]=districtFlights[f]
 const a=phase+(f===4?.245:.186+f*.006)*time, u=rx*Math.sin(a),v=rz*Math.cos(a)
 const ct=Math.cos(rot),st=Math.sin(rot),dx=rx*Math.cos(a),dz=-rz*Math.sin(a)
 const x=cx+u*ct-v*st,z=cz+u*st+v*ct
 const heading=Math.atan2(dx*ct-dz*st,dx*st+dz*ct)
 return {x,z,heading}
}
function anchor(f,j,time){
 const l=leader(f,time)
 const side=[0,-4.3,5.3,-6.8,4.5,-2.8,8.1][j]+1.1*Math.sin(.59*time+j*1.64+f)
 const back=[0,-4.1,-3.0,-8.2,-9.0,-13.0,-10.8][j]+1.4*Math.sin(.35*time+j*2.11)
 const ss=Math.sin(l.heading),cc=Math.cos(l.heading)
 return {x:l.x+ss*back+cc*side,z:l.z+cc*back-ss*side}
}
export function createDistrictFlock(roof){
 let tick=0,poses=[]
 const history=Array.from({length:horizon},()=>Array(flockSize))
 const altitude=(f,j,time,x,z,vx,vz)=>{
  // Look ahead along the steered heading, not just beneath the current point.
  const base=(f===4?7.8:20.5)+j*.58+1.65*Math.sin(time*.49+j*.8+f)
  let h=Math.max(base,roof.envelope(x,z)+clearance+3.2,roof.envelope(x+vx*.9,z+vz*.9)+clearance+1.6)
  for(const t of [0,.4,.9,1.45,2.25,3.1]){
   const next=roof.height(x+vx*t,z+vz*t,2.4)+clearance+.65
   h=Math.max(h,next-t*1.75)
  }
  return h
 }
 function initialize(){
  poses=Array.from({length:flockSize},(_,id)=>{
   const f=Math.floor(id/perFlock),j=id%perFlock,p=anchor(f,j,0),next=anchor(f,j,.1)
   const vx=(next.x-p.x)*10,vz=(next.z-p.z)*10
   return {...p,id,flock:f,vx,vz,vy:0,y:altitude(f,j,0,p.x,p.z,vx,vz),yaw:Math.atan2(vx,vz),bank:0,flap:0,fold:0,pitch:0}
  })
  for(const frame of history)for(const p of poses)frame[p.id]={...p}
 }
 initialize()
 function step(){
  const time=(++tick)*dt
  poses=poses.map(p=>{
   const f=p.flock,j=p.id%perFlock,target=anchor(f,j,time+.78)
   let xMean=0,zMean=0,xAlign=0,zAlign=0,rx=0,rz=0,count=0
   for(let i=f*perFlock;i<(f+1)*perFlock;i++){
    const q=poses[i]
    if(q.id===p.id)continue
    const dx=p.x-q.x,dz=p.z-q.z,d=Math.hypot(dx,dz)
    if(d<24){xMean+=q.x;zMean+=q.z;xAlign+=q.vx;zAlign+=q.vz;count++}
    if(d<4.5){
     const gap=Math.max(.3,d)
     rx+=(4.5-gap)*dx/gap;rz+=(4.5-gap)*dz/gap
    }
   }
   const air=windAt(time,p.x,p.z)
   const ax=(target.x-p.x)*1.18-p.vx*.92+rx*4+air*.28+(count?((xAlign/count-p.vx)*.31+(xMean/count-p.x)*.11):0)
   const az=(target.z-p.z)*1.18-p.vz*.92+rz*4-air*.17+(count?((zAlign/count-p.vz)*.31+(zMean/count-p.z)*.11):0)
   const a=speedLimit(ax,az,13)
   const u=p.vx+ax*a*dt,v=p.vz+az*a*dt,max=speedLimit(u,v,18)
   const vx=u*max,vz=v*max,x=p.x+vx*dt,z=p.z+vz*dt
   const aim=altitude(f,j,time,x,z,vx,vz)
   const vy=clamp(p.vy+((aim-p.y)*3.1-p.vy*2.5)*dt,-5.2,8.7)
   const y=Math.max(p.y+vy*dt,roof.height(x,z,1.4)+clearance)
   const cruise=(Math.sin(time*.92+pick(p.id*5)*6.3)+1)/2
   const wave=time*(14+pick(p.id)*5)+p.id*2.39
   const power=.25+.56*clamp(cruise*2-.55,0,1)
   const yaw=Math.atan2(vx,vz)
   const turn=clamp((Math.sin(yaw-p.yaw)/dt)*.38,-.54,.54)
   return {...p,x,z,y,vx,vz,vy,yaw,bank:p.bank+(turn-p.bank)*.18,
    pitch:-Math.atan2(vy,Math.hypot(vx,vz))*.59,flap:power*Math.sin(wave),fold:power*.36*Math.cos(wave)}
  })
  const row=history[tick%horizon]
  for(const p of poses)row[p.id]=p
 }
 return {
  advance(time){const goal=Math.max(0,Math.floor(time/dt+1e-7));while(tick<goal)step();return poses},
  history(id,age){const prior=Math.max(0,tick-Math.min(horizon-1,Math.floor(age/dt)));return history[prior%horizon][id]}
 }
}
