// Appearance only: the solver simulates historical raster cells, never individual inventory trees.
export function inventoryLoss(trees,scenario){
 if(!scenario?.removed||!Array.isArray(scenario.extent)||!scenario.cells?.length)return new Set()
 const [x0,z0,x1,z1]=scenario.extent
 const total=scenario.removed===scenario.before
 const cells=new Set(scenario.cells.map(([x,z])=>x+':'+z))
 const lost=new Set()
 for(const tree of trees){
  const [x,z]=tree.p
  if(x<x0||x>=x1||z<z0||z>=z1)continue
  if(total){lost.add(tree.id);continue}
  // Approximate display overlap between a generic inventory crown and 2m historical cells.
  const r=Number.isFinite(tree.dbh)?Math.min(4.6,Math.max(1.35,1.1+tree.dbh*.037)):2.2
  const cx=x0+1+2*Math.floor((x-x0)/2),cz=z0+1+2*Math.floor((z-z0)/2)
  for(let dx=-4;dx<=4&&!lost.has(tree.id);dx+=2)for(let dz=-4;dz<=4;dz+=2){
   if(Math.hypot(cx+dx-x,cz+dz-z)<=r+.8&&cells.has((cx+dx)+':'+(cz+dz))){lost.add(tree.id);break}
  }
 }
 return lost
}
export function projectInstances({array,base,owners},hidden){
 for(let i=0;i<owners.length;i++)array[i*16+13]=hidden.has(owners[i])?-10000:base[i]
}
export function instanceVisibility(batch,owners){
 const attr=batch.instanceMatrix,array=attr.array,base=owners.map((_,i)=>array[i*16+13])
 return hidden=>{projectInstances({array,base,owners},hidden);attr.needsUpdate=true}
}
