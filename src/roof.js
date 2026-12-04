// Render-only inference. Keep every supported roof below its recorded tier maximum.
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]]
const length=v=>Math.hypot(...v)
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0]
const mix=(a,b,t=.5)=>a.map((x,i)=>x+(b[i]-x)*t)

function rectangularOutline(ring){
 const corners=ring.slice(0,-1).filter((p,i,a)=>!i||length(sub(p,a[i-1]))>.025)
 for(let pass=0;pass<3&&corners.length>4;pass++){
  const straight=corners.findIndex((p,i)=>{
   const a=sub(p,corners.at(i-1)),b=sub(corners[(i+1)%corners.length],p)
   return dot(a,b)>0&&Math.abs(cross(a,b))/Math.max(.01,length([a[0]+b[0],a[1]+b[1]]))<.085
  })
  if(straight<0)break
  corners.splice(straight,1);pass--
 }
 if(corners.length!==4)return null
 const sides=corners.map((p,i)=>sub(corners[(i+1)%4],p)), sizes=sides.map(length)
 if(sizes.some(l=>l<2.8)||sides.some((v,i)=>Math.abs(dot(v,sides[(i+1)%4]))>sizes[i]*sizes[(i+1)%4]*.12))return null
 if([0,1].some(i=>Math.abs(sizes[i]-sizes[i+2])>Math.max(.25,sizes[i]*.08)))return null
 return sizes[0]>=sizes[1]?corners:[corners[1],corners[2],corners[3],corners[0]]
}

export function roofFor(building){
 const {rings,roof,h}=building
 if(!['Gable','Hip','Pyramid','Shed'].includes(roof)||rings.length!==1||!Number.isFinite(h)||h<2.65)return null
 const footprint=rectangularOutline(rings[0]);if(!footprint)return null
 const [a,b,c,d]=footprint
 const width=(length(sub(a,d))+length(sub(b,c)))/2, span=(length(sub(a,b))+length(sub(c,d)))/2
 const rise=Math.min(3.4,h*.34,width*(roof==='Shed'?.16:.29)), eave=h-rise
 if(rise<.6)return null
 const pos=(p,z=eave)=>[p[0],z,p[1]]
 const A=pos(a),B=pos(b),C=pos(c),D=pos(d)
 const tri=(a,b,c)=>[a,b,c], quad=(a,b,c,d)=>[tri(a,b,c),tri(a,c,d)]
 if(roof==='Shed'){
  const hiA=pos(a,h),hiB=pos(b,h)
  return {eave,faces:quad(hiA,hiB,C,D),walls:[...quad(A,B,hiB,hiA),tri(B,C,hiB),tri(D,A,hiA)],ridges:[[hiA,hiB]]}
 }
 if(roof==='Pyramid'||roof==='Hip'&&span/width<1.15){
  const peak=pos(mix(mix(a,d),mix(b,c)),h)
  return {eave,faces:[tri(A,B,peak),tri(B,C,peak),tri(C,D,peak),tri(D,A,peak)],walls:[],ridges:[A,B,C,D].map(p=>[p,peak])}
 }
 const inset=roof==='Hip'?Math.min(.43,width/span*.43):0
 const U=pos(mix(mix(a,d),mix(b,c),inset),h),V=pos(mix(mix(b,c),mix(a,d),inset),h)
 const faces=[...quad(A,B,V,U),...quad(C,D,U,V)]
 const ends=[tri(D,A,U),tri(B,C,V)]
 return {eave,faces:roof==='Hip'?[...faces,...ends]:faces,walls:roof==='Gable'?ends:[],ridges:roof==='Hip'?[[U,V],[A,U],[D,U],[B,V],[C,V]]:[[U,V]]}
}
