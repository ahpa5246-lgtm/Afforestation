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
export function birdPose(t,i){
 const a=t*(.215+i*.018)+[1.84,2.12,2.39][i]
 const x=12-i*1.8+(19+i*2.4)*Math.sin(a)
 const z=-8-i*3+(17+i*1.3)*Math.sin(a*2+.1*i)
 const phase=(t+i*.19)%(3.8+i*.22)
 const glide=1-Math.min(1,Math.max(0,(phase-1.6)*2),Math.max(0,(3.7-phase)*2))
 return {x,y:5.4+i*.85+.6*Math.sin(2*a+i)+.35*Math.sin(3*a),z,
  yaw:Math.atan2((19+i*2.4)*Math.cos(a),(34+i*2.6)*Math.cos(a*2+.1*i)),
  bank:.26*Math.sin(a*2+.25),flap:Math.sin(tau*(3.3+i*.19)*t+i)*.72*glide,
  fold:Math.cos(tau*(3.3+i*.19)*t+i)*.21*glide}
}
export function motionMode({architecture,holographic,active,camera,analytical,enabled}){
 if(!architecture||holographic||!active||analytical||!['park','street','lygon'].includes(camera))return 'off'
 return enabled?'animated':'still'
}
