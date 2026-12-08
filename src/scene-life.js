import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import paths from '../eco/footpaths.json'
import {roadInventory} from './street-detail.js'
import {birdPose,breezeExpression,grassLayout} from './scene-motion.js'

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
const plumage=['#bc7837','#795138','#e8ba60','#dbce9e','#292d2b'].map(color=>new T.MeshStandardMaterial({color,roughness:.82}))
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
function makeBird(){
 const bird=new T.Group(),parts=[
  [0,oval(0,0,0,.075,.083,.161)],[3,oval(0,-.035,.045,.064,.055,.109)],
  [0,oval(0,.049,.124,.05,.058,.068)]
 ]
 const beak=new T.ConeGeometry(.021,.082,10)
 beak.rotateX(Math.PI/2);beak.translate(0,.035,.207);parts.push([1,beak])
 for(const side of [-1,1]){
  parts.push([4,oval(side*.043,.069,.155,.014,.012,.013)])
  for(let i=0;i<3;i++)parts.push([1,oval(side*.027*i,-.01,-.151,.024,.014,.131,side*.17*i)])
 }
 combine(bird,parts)
 const wings=[]
 for(const dir of [-1,1]){
  const shoulder=new T.Group(),tip=new T.Group()
  shoulder.position.set(dir*.044,.016,.033);tip.position.set(dir*.174,.006,-.035)
  combine(shoulder,[
   [0,oval(dir*.087,0,-.018,.123,.035,.071,dir*.20)],
   [2,oval(dir*.11,.018,.003,.101,.022,.046,dir*.23)],
   ...Array.from({length:5},(_,i)=>[i%2,oval(dir*(.054+.026*i),-.011,-.060,.052,.016,.065,dir*(.18+i*.13))])
  ])
  combine(tip,Array.from({length:6},(_,i)=>[i<2?2:1,oval(dir*(.035+i*.014),-.003,-.033+i*.009,
   .064+i*.009,.013,.024,dir*(.55-i*.04))]))
  shoulder.add(tip);bird.add(shoulder);wings.push([dir,shoulder,tip])
 }
 return {bird,wings}
}
export function sceneLife(clock){
 const group=new T.Group();group.name='Illustrative Carlton living landscape'
 const grass=parkGrass(clock);group.add(grass)
 const flock=Array.from({length:3},(_,i)=>{
  const rig=makeBird();rig.bird.scale.setScalar(.92+i*.12);group.add(rig.bird);return rig
 })
 const update=(time,mode)=>{
  const animated=mode==='animated'
  group.visible=mode!=='off'
  clock.time.value=time
  clock.strength.value=animated?1:0
  if(!animated){for(const {bird} of flock)bird.visible=false;return}
  flock.forEach(({bird,wings},i)=>{
   const p=birdPose(time,i)
   bird.visible=true;bird.position.set(p.x,p.y,p.z);bird.rotation.set(0,p.yaw,p.bank,'YXZ')
   for(const [dir,shoulder,tip] of wings){
    shoulder.rotation.z=dir*p.flap
    shoulder.rotation.y=dir*p.fold*.55
    tip.rotation.z=dir*(p.flap*.38+.13)
    tip.rotation.y=dir*p.fold
   }
  })
 }
 return {group,update,grass:grass.count,birds:flock.length}
}
