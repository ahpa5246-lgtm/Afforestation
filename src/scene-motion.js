// Rendering-only wind field, in local Carlton coordinates. No weather or heat inputs.
const tau=2*Math.PI
export const breezeExpression='0.55 + 0.25*sin(1.45*t - 0.17*x + 0.09*z) + 0.15*sin(2.9*t - 0.07*x - 0.12*z)'
export const windAt=(t,x,z)=>.55+.25*Math.sin(1.45*t-.17*x+.09*z)+.15*Math.sin(2.9*t-.07*x-.12*z)
const rnd=i=>{const x=Math.sin(127.1*i+311.7)*43758.5453;return x-Math.floor(x)}
const inside=(x,z,ring)=>{
 let hit=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i],[c,d]=ring[j]
  if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))hit=!hit
 }
 return hit
}
export const pointInSurface=(x,z,[outer,...holes])=>inside(x,z,outer)&&!holes.some(r=>inside(x,z,r))
export function grassLayout(exclusions){
 const masks=exclusions.map(rings=>{
  const xx=rings[0].map(p=>p[0]),zz=rings[0].map(p=>p[1])
  return [Math.min(...xx),Math.max(...xx),Math.min(...zz),Math.max(...zz),rings]
 }).filter(([a,b,c,d])=>b>-43&&a<43&&d>-73&&c<27)
 const clear=(x,z)=>!masks.some(([a,b,c,d,r])=>x>=a&&x<=b&&z>=c&&z<=d&&pointInSurface(x,z,r))
 const blades=[]
 // Cluster 6–10 blades per tuft. More detail around the walk-through camera.
 for(let i=0;i<2070;i++){
  const a=i*37, close=i<1420, foreground=i<440
  const x=foreground?2+22*rnd(a+1):close?-15+60*rnd(a+1):-42+84*rnd(a+1)
  const z=foreground?-24+25*rnd(a+2):close?-36+57*rnd(a+2):-72+98*rnd(a+2)
  if(!clear(x,z))continue
  const size=.07+.16*(rnd(a+3)**1.8)
  for(let j=0;j<6+Math.floor(rnd(a+4)*5);j++){
   const n=i*103+j*11,r=.04+.145*rnd(n+9),yaw=tau*rnd(n+1)
   const px=Math.max(-42.95,Math.min(42.95,x+Math.cos(yaw)*r))
   const pz=Math.max(-72.95,Math.min(26.95,z+Math.sin(yaw)*r))
   if(clear(px,pz))blades.push({x:px,z:pz,h:size*(.72+.45*rnd(n+3)),w:.008+.016*rnd(n+4),yaw,tone:rnd(n+5)})
  }
 }
 return blades
}
export function birdPose(t,i,aerial=false){
 const a=t*(.215+i*.018)+(aerial?[.91,2.90,4.78]:[1.84,2.12,2.39])[i]
 const rx=(aerial?26:19)+i*2.4, rz=(aerial?21:17)+i*1.3
 const x=(aerial?5:12)-i*1.8+rx*Math.sin(a)
 const z=-8-i*3+rz*Math.sin(a*2+.1*i)
 const phase=((t+i*.19)%(3.8+i*.22)+(3.8+i*.22))%(3.8+i*.22)
 const glide=1-Math.min(1,Math.max(0,(phase-1.6)*2),Math.max(0,(3.7-phase)*2))
 return {x,y:(aerial?15.8:5.4)+i*(aerial?2.1:.85)+(aerial?1.45:.6)*Math.sin(2*a+i)+.35*Math.sin(3*a),z,
  yaw:Math.atan2(rx*Math.cos(a),2*rz*Math.cos(a*2+.1*i)),
  bank:.26*Math.sin(a*2+.25),flap:Math.sin(tau*((aerial?1.45:3.3)+i*.19)*t+i)*.72*glide,
  fold:Math.cos(tau*((aerial?1.45:3.3)+i*.19)*t+i)*.21*glide}
}
export function motionMode({architecture,holographic,active,camera,analytical,enabled}){
 if(!architecture||holographic||!active||analytical||!['orbit','park','street','lygon'].includes(camera))return 'off'
 return enabled?'animated':'still'
}

const wrap=(n,count)=>((n%count)+count)%count
export function emberPose(time,age,flier,k,aerial){
 const p=birdPose(time-age,flier,aerial), n=flier*179+k*37
 const gust=windAt(time-age,p.x,p.z)
 const decay=Math.exp(-1.8*age), gain=(1-decay)/1.8
 const right=(rnd(n+8)-.5)*(aerial?4:1.05)
 const speed=(aerial?3:1.1)+gust*1.5
 const back=(aerial?1.5:.22)+gain*(aerial?2.8:1.45)
 return {
  x:p.x-Math.sin(p.yaw)*back+Math.cos(p.yaw)*right*gain+speed*.86*age,
  y:p.y+.15+gain*(rnd(n+10)-.35)*(aerial?2.05:1.45)-.5*(aerial?1.7:2.65)*age*age,
  z:p.z-Math.cos(p.yaw)*back-Math.sin(p.yaw)*right*gain-speed*.51*age,
  alpha:Math.max(0,1-age/(aerial?1.5:1.2))**1.8*(.55+.45*rnd(n+5)),
  size:.64+.72*rnd(n+6)
 }
}
export function windTracer(time,i,kind){
 const n=i*79, leaf=kind==='leaf'
 const x=-40+rnd(n+1)*70,z=-54+rnd(n+2)*73
 const period=(leaf?2.4:5.6)+rnd(n+3)*(leaf?3:3.4)
 const life=wrap(time+rnd(n+4)*period,period)/period
 const age=life*period
 const phase=age*1.45-n*.17
 // Integral of a smooth background breeze plus an oscillating gust.
 const dist=(leaf?1.8:3.3)*age+.78*(Math.cos(-n*.17)-Math.cos(phase))/1.45
 const lift=(leaf?.64:2.2)*Math.sin(Math.PI*life)
 return {x:x+.86*dist,y:(leaf?.44:.65)+lift+Math.sin(age*2.7+n)*lift*.27,z:z-.51*dist,
  alpha:Math.sin(Math.PI*life)**2,life,phase:age*5.5+n}
}
