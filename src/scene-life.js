import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import paths from '../eco/footpaths.json'
import {roadInventory} from './street-detail.js'
import {birdPose,breezeExpression,grassLayout} from './scene-motion.js'
import {atmosphere} from './scene-atmosphere.js'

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
 const base=new T.Color('#41582e'),tip=new T.Color('#c2cd7a')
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
 const pose=new T.Object3D(), dull=new T.Color('#bfcab4'), green=new T.Color('#e8f1bd')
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
 const g=new T.SphereGeometry(1,10,7)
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
   ...Array.from({length:6},(_,i)=>[i%3===1?2:0,oval(dir*(.041+.019*i),-.008,-.057-i*.003,
    .048,.013,.078+i*.005,dir*(.40+i*.09))])
  ])
  combine(tip,Array.from({length:7},(_,i)=>[
   i===6?3:i%3===1?0:2,oval(dir*(.048+i*.018),-.003,-.105+i*.015,
   .101+i*.013,.013,.030-i*.002,dir*(.76-i*.058))
  ]))
  shoulder.add(tip);bird.add(shoulder);wings.push([dir,shoulder,tip])
 }
 return {bird,wings}
}
export function sceneLife(clock){
 const group=new T.Group();group.name='Illustrative Carlton living landscape'
 const grass=parkGrass(clock);group.add(grass)
 const effects=atmosphere();group.add(effects.root)
 const flock=Array.from({length:3},(_,i)=>{
  const rig=makeBird();rig.bird.scale.setScalar(.92+i*.12);group.add(rig.bird);return rig
 })
 const update=(time,mode,camera,pixelRatio)=>{
  const aerial=camera==='orbit'||camera==='park'
  const animated=mode==='animated'
  group.visible=mode!=='off'
  clock.time.value=time
  clock.strength.value=animated?1:0
  effects.root.visible=animated
  if(!animated){for(const {bird} of flock)bird.visible=false;return}
  effects.update(time,aerial,pixelRatio)
  const scale=camera==='orbit'?16:camera==='park'?4.9:1.16
  flock.forEach(({bird,wings},i)=>{
   const p=birdPose(time,i,aerial)
   bird.scale.setScalar(scale*(.9+i*.12))
   bird.visible=true;bird.position.set(p.x,p.y,p.z);bird.rotation.set(0,p.yaw,p.bank,'YXZ')
   for(const [dir,shoulder,tip] of wings){
    shoulder.rotation.z=dir*p.flap
    shoulder.rotation.y=dir*p.fold*.55
    tip.rotation.z=dir*(p.flap*.38+.13)
    tip.rotation.y=dir*p.fold
   }
  })
 }
 return {group,update,grass:grass.count,birds:flock.length,embers:effects.embers,loose:effects.leaves}
}
