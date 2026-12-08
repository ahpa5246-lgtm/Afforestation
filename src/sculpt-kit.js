import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {kitNames} from './sculpt-spec.js'

export async function loadSculptKit(){
 const source=import.meta.env.BASE_URL+'assets/streetscape/carlton-sculpt.glb'
 const bytes=await fetch(source,{signal:AbortSignal.timeout(6500)})
 if(!bytes.ok)throw Error('Sculpture kit HTTP '+bytes.status)
 const model=await new GLTFLoader().parseAsync(await bytes.arrayBuffer(),'')
 model.scene.updateMatrixWorld(true)
 const result=new Map()
 for(const name of kitNames){
  const root=model.scene.getObjectByName(name)
  if(!root)throw Error('Missing sculpt profile '+name)
  const inverse=root.matrixWorld.clone().invert(), byMaterial=new Map()
  root.traverse(node=>{
   if(!node.isMesh)return
   const g=node.geometry.index?node.geometry.toNonIndexed():node.geometry.clone()
   g.applyMatrix4(inverse.clone().multiply(node.matrixWorld))
   for(const a of Object.keys(g.attributes))if(a!=='position'&&a!=='normal')g.deleteAttribute(a)
   if(!g.attributes.normal)g.computeVertexNormals()
   if(!byMaterial.has(node.material))byMaterial.set(node.material,[])
   byMaterial.get(node.material).push(g)
  })
  const assemblies=[]
  for(const [mat,pieces] of byMaterial){
   const joined=mergeGeometries(pieces)
   pieces.forEach(g=>g.dispose())
   const indexed=mergeVertices(joined,1e-5);joined.dispose()
   // Wall backing means glazing is a solid reflective surface, not fake interiors.
   if(mat.name.includes('glass'))mat.envMapIntensity=1.3
   if(mat.name.includes('limestone')||mat.name.includes('molding'))mat.roughness=.79
   mat.side=T.DoubleSide
   assemblies.push([indexed,mat])
  }
  if(!assemblies.length)throw Error('Empty sculpt profile '+name)
  result.set(name,assemblies)
 }
 return result
}
export function placeSculptKit(group,kit,placements){
 if(!kit)return 0
 const pose=new T.Object3D()
 let count=0
 for(const [name,assemblies] of kit){
  const points=placements[name]||[]
  if(!points.length)continue
  count+=points.length
  for(const [geometry,material] of assemblies){
   const batch=new T.InstancedMesh(geometry,material,points.length)
   batch.name='Carlton Blender module · '+name
   points.forEach(({x,y,z,yaw,sx,sy,sz},i)=>{
    pose.position.set(x,y,z);pose.rotation.y=yaw;pose.scale.set(sx,sy,sz);pose.updateMatrix()
    batch.setMatrixAt(i,pose.matrix)
   })
   batch.receiveShadow=true;batch.computeBoundingSphere()
   group.add(batch)
  }
 }
 return count
}
