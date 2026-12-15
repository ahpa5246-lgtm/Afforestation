export function mapLabelAt(line,distance){
 let d=Math.max(0,distance)
 for(let j=1;j<line.length;j++){
  const [x,z]=line[j-1],dx=line[j][0]-x,dz=line[j][1]-z,l=Math.hypot(dx,dz)
  if(l<=1e-8)continue
  if(d<=l)return [x+dx*d/l,z+dz*d/l,Math.atan2(dz,dx)]
  d-=l
 }
 return null
}
export function nearestEdgeAngle(x,z,edges,maxDistance=6){
 let max=maxDistance**2,angle=0
 for(const [[a,b],[c,d]] of edges){
  const dx=c-a,dz=d-b, len=dx*dx+dz*dz
  if(len<.1)continue
  const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/len)), distance=(x-a-t*dx)**2+(z-b-t*dz)**2
  if(distance<max){max=distance;angle=-Math.atan2(dz,dx)}
 }
 return angle
}
export function grateHeight(at,x,z){
 return at('footway',x,z)?.289:at('tram',x,z)?.253:at('kerb',x,z)?.307:.247
}
