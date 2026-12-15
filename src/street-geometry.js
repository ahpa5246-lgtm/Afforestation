// Presentation-only conflict checks; none of these masks replace the tree inventory or solver.
const inRing=(x,z,ring)=>{
 let inside=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i],[c,d]=ring[j]
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside
 }
 return inside
}
export function roadLookup(surfaces){
 const index=Object.fromEntries(Object.entries(surfaces).map(([key,polys])=>[key,polys.map(([top,...holes])=>{
  const xs=top.map(p=>p[0]), zs=top.map(p=>p[1])
  return {xmin:Math.min(...xs),xmax:Math.max(...xs),zmin:Math.min(...zs),zmax:Math.max(...zs),top,holes}
 })]))
 return (key,x,z)=>index[key]?.some(p=>x>=p.xmin&&x<=p.xmax&&z>=p.zmin&&z<=p.zmax
  &&inRing(x,z,p.top)&&!p.holes.some(r=>inRing(x,z,r)))??false
}
export function visibleInventory(items,roads){
 const inSurface=roadLookup(roads.surfaces), conflicts=new Set(roads.carriagewayConflicts), medians=new Set(roads.medianTrees)
 return items.filter(({id,p:[x,z]})=>{
  if(medians.has(id))return true
  return !conflicts.has(id)&&!((inSurface('carriageway',x,z)||inSurface('tram',x,z))&&!inSurface('footway',x,z)
   &&!inSurface('medianGravel',x,z)&&!inSurface('medianGrass',x,z)&&!inSurface('medianPaved',x,z))
 })
}
export function interiorMark(paved,x,z,width,length,angle){
 const c=Math.cos(angle),s=Math.sin(angle),samples=Math.max(2,Math.ceil(length/.22))
 for(let j=0;j<=samples;j++)for(const u of [-.5,0,.5]){
  const v=length*(j/samples-.5), w=u*width
  if(!paved(x+w*c+v*s,z-w*s+v*c))return false
 }
 return true
}
