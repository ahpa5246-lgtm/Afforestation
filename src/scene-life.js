import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import paths from '../eco/footpaths.json'
import {roadInventory} from './street-detail.js'
import {breezeExpression,grassLayout} from './scene-motion.js'
import {atmosphere} from './scene-atmosphere.js'
import {createDistrictFlock,makeRoofIndex,flockSize,districtFlights,wingsScale} from './district-flock.js'

// Instanced vegetation moves in a common world wind while roots remain fixed.
// The shadow cache and all analytical outputs deliberately remain static.
export function withWind(material,clock,kind){
 const grass=kind==='grass'
 material.onBeforeCompile=shader=>{
  shader.uniforms.livingTime=clock.time
  shader.uniforms.livingStrength=clock.strength
  shader.vertexShader='uniform float livingTime; uniform float livingStrength;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   #ifdef USE_INSTANCING
    float t = livingTime;
    float x = instanceMatrix[3].x;
    float z = instanceMatrix[3].z;
    float gust = ${breezeExpression};
    vec3 wind = vec3(0.86, 0.0, -0.51);
    vec3 axisX = instanceMatrix[0].xyz;
    vec3 axisY = instanceMatrix[1].xyz;
    vec3 axisZ = instanceMatrix[2].xyz;
    vec3 localWind = vec3(dot(axisX,wind)/dot(axisX,axisX),
      dot(axisY,wind)/dot(axisY,axisY),dot(axisZ,wind)/dot(axisZ,axisZ));
    float flex = ${grass?'position.y * position.y * length(axisY) * 0.90':'0.12 * (0.72 + 0.28 * position.y)'};
    transformed += localWind * gust * flex * livingStrength;
   #endif
  `)
 }
 material.customProgramCacheKey=()=>kind+'-carlton-wind-v1'
 return material
}
export function grassGustMaterial(material,clock){
 material.onBeforeCompile=shader=>{
  shader.uniforms.sceneGustTime=clock.time;shader.uniforms.sceneGustStrength=clock.strength
  shader.vertexShader='varying vec2 scenePatch;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n scenePatch=position.xz;')
  shader.fragmentShader='varying vec2 scenePatch; uniform float sceneGustTime; uniform float sceneGustStrength;\n'+
   shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    float t=sceneGustTime,x=scenePatch.x,z=scenePatch.y;
    float gust=${breezeExpression};
    float gustMask=smoothstep(.44,.92,gust)*sceneGustStrength;
    diffuseColor.rgb *= 1.0 + vec3(0.13,0.16,0.11)*gustMask;`)
 }
 material.customProgramCacheKey=()=> 'scene-gust-ground-v1'
 return material
}
function bladeGeometry(){
 const p=[],colors=[],indices=[]
 const base=new T.Color('#394d2b'),tip=new T.Color('#9caa66')
 for(let i=0;i<=5;i++){
  const y=i/5,w=.53*(1-y)**.83+.009,z=.72*y*y
  for(const [u,r] of [[-w,0],[0,.16*(1-y)],[w,0]]){
   p.push(u,y,z+r);colors.push(...base.clone().lerp(tip,Math.pow(y,.65)*(u===0?.94:.7)).toArray())
  }
  if(i<5)for(let s=0;s<2;s++){
   const a=i*3+s;indices.push(a,a+1,a+3,a+1,a+4,a+3)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals()
 return g
}
function parkGrass(clock){
 const flags=['carriageway','gutter','medianPaved','footway','kerb']
 const exclusions=[...paths.polygons,...flags.flatMap(key=>roadInventory.surfaces[key])]
 const specs=grassLayout(exclusions)
 const material=withWind(new T.MeshStandardMaterial({
  side:T.DoubleSide,vertexColors:true,roughness:.94,emissive:'#25351c',emissiveIntensity:.16
 }),clock,'grass')
 const mesh=new T.InstancedMesh(bladeGeometry(),material,specs.length)
 mesh.name='Rooted curved blades outside mapped paving'
 const pose=new T.Object3D(), dull=new T.Color('#afbea1'), green=new T.Color('#cad79e')
 specs.forEach(({x,z,h,w,yaw,tone},i)=>{
  pose.position.set(x,.354,z);pose.rotation.set(0,yaw,0);pose.scale.set(w,h,h*.52);pose.updateMatrix()
  mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,dull.clone().lerp(green,tone))
 })
 mesh.computeBoundingSphere();mesh.boundingSphere.radius+=.35;mesh.receiveShadow=true
 return mesh
}
const plumage=['#f69b29','#d06914','#ffda6a','#ffe49e','#ffae2b'].map((color,i)=>
 new T.MeshStandardMaterial({color,roughness:.37,metalness:.18,emissive:color,emissiveIntensity:[.58,.33,1.55,2.6,1.05][i]}))
function combine(parent,parts){
 for(let i=0;i<plumage.length;i++){
  const pieces=parts.filter(p=>p[0]===i).map(p=>p[1])
  if(pieces.length){
   const geo=mergeGeometries(pieces)
   parent.add(new T.Mesh(geo,plumage[i]));pieces.forEach(g=>g.dispose())
  }
 }
}
function oval(x,y,z,sx,sy,sz,ry=0,rz=0){
 const g=new T.SphereGeometry(1,8,5)
 g.scale(sx,sy,sz);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z)
 return g
}
// No beak, eyes or literal bird body: articulated gilded feathers around a solar core.
function makeBird(){
 const bird=new T.Group(),parts=[
  [2,oval(0,0,0,.052,.058,.16)],[3,oval(0,.023,.044,.028,.031,.111)],
  [4,oval(0,-.02,-.14,.028,.022,.125)]
 ]
 for(const side of [-1,1])for(let i=0;i<3;i++){
  parts.push([i===0?3:0,oval(side*(.025+.025*i),-.018,-.14,.014,.017,.14-i*.018,side*(.18+i*.16))])
 }
 combine(bird,parts)
 const wings=[]
 for(const dir of [-1,1]){
  const shoulder=new T.Group(),tip=new T.Group()
  shoulder.position.set(dir*.038,.014,.03);tip.position.set(dir*.158,.009,-.019)
  combine(shoulder,[
   [0,oval(dir*.083,0,-.011,.112,.024,.062,dir*.20)],
   [3,oval(dir*.092,.023,.007,.088,.014,.026,dir*.22)],
   [1,oval(dir*.090,-.012,.006,.092,.009,.029,dir*.20)],
   ...Array.from({length:6},(_,i)=>[i%3===1?2:0,oval(dir*(.041+.019*i),-.008,-.057-i*.003,
    .048,.013,.078+i*.005,dir*(.40+i*.09))])
  ])
  combine(tip,Array.from({length:7},(_,i)=>[
   i===6?3:i%3===1?0:2,oval(dir*(.048+i*.018),-.003,-.105+i*.015,
   .101+i*.013,.013,.030-i*.002,dir*(.76-i*.058))
  ]))
  for(let k=0;k<4;k++){
   const seam=oval(dir*(.042+k*.028),.008,-.097+k*.017,.083+k*.006,.005,.006,dir*(.72-k*.045))
   tip.add(new T.Mesh(seam,plumage[k%2?4:3]))
  }
  shoulder.add(tip);bird.add(shoulder);wings.push([dir,shoulder,tip])
 }
 return {bird,wings}
}
// Five instanced draw batches: core, two wing roots and two articulated primaries.
function flightMeshes(root){
 const rig=makeBird()
 const joints=[rig.bird,...rig.wings.flatMap(([,shoulder,tip])=>[shoulder,tip])]
 const paint=new T.MeshStandardMaterial({color:'#ffffff',vertexColors:true,roughness:.46,metalness:.13,
  emissive:'#ed791a',emissiveIntensity:.35})
 const batches=joints.map(joint=>{
  const parts=joint.children.filter(p=>p.isMesh).map(({geometry,material})=>{
   const rgb=new Float32Array(geometry.attributes.position.count*3)
   for(let i=0;i<rgb.length;i+=3)material.color.toArray(rgb,i)
   geometry.setAttribute('color',new T.BufferAttribute(rgb,3))
   return geometry
  })
  const mesh=new T.InstancedMesh(mergeGeometries(parts),paint,flockSize)
  parts.forEach(p=>p.dispose())
  mesh.name='Bathed gold · articulated flock';mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(mesh);return mesh
 })
 return { update(poses,camera){
  for(const p of poses){
   rig.bird.scale.setScalar(wingsScale(camera,p.id))
   rig.bird.position.set(p.x,p.y,p.z)
   rig.bird.rotation.set(p.pitch,p.yaw,p.bank,'YXZ')
   for(const [dir,shoulder,tip] of rig.wings){
    shoulder.rotation.set(0,dir*p.fold*.55,dir*p.flap)
    tip.rotation.set(0,dir*p.fold,dir*(p.flap*.43+.1))
   }
   rig.bird.updateMatrixWorld(true)
   batches.forEach((batch,i)=>batch.setMatrixAt(p.id,joints[i].matrixWorld))
  }
  batches.forEach(m=>m.instanceMatrix.needsUpdate=true)
 }}
}
export function sceneLife(clock){
 const group=new T.Group();group.name='Illustrative Carlton living landscape'
 const grass=parkGrass(clock);group.add(grass)
 const effects=atmosphere(flockSize);group.add(effects.root)
 const birds=new T.Group();group.add(birds)
 const flock=flightMeshes(birds)
 let sim=createDistrictFlock(makeRoofIndex([]))
 const update=(time,mode,camera,pixelRatio,keepGrass=false)=>{
  const aerial=camera==='orbit'||camera==='park',animated=mode==='animated'
  group.visible=mode!=='off'||keepGrass
  grass.visible=group.visible
  clock.time.value=time
  clock.strength.value=animated?1:0
  effects.root.visible=birds.visible=animated
  if(!animated)return
  const poses=sim.advance(time)
  effects.update(time,aerial,pixelRatio,sim.history)
  flock.update(poses,camera)
 }
 return {group,update,grass:grass.count,birds:flockSize,flocks:districtFlights.length,
  embers:effects.embers,loose:effects.leaves,setBuildings(buildings){sim=createDistrictFlock(makeRoofIndex(buildings))}}
}
