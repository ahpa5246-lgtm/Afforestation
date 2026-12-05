// Only use on transient layers. Shared tree geometry belongs to the scene,
// and InstancedMesh itself owns GPU instance matrices and colors.
export function disposeTransientLayer(layer, sharedGeometry){
 const geometries=new Set(),materials=new Set()
 layer.removeFromParent()
 layer.traverse(node=>{
  if(!node.isMesh)return
  if(node.isInstancedMesh)node.dispose()
  if(node.geometry&&!sharedGeometry.has(node.geometry))geometries.add(node.geometry)
  for(const material of [node.material].flat())if(material)materials.add(material)
 })
 for(const geometry of geometries)geometry.dispose()
 for(const material of materials)material.dispose()
}
