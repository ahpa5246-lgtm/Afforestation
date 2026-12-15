import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {shouldRotate} from './hub-policy.js'

const v=(x,y,z)=>new T.Vector3(x,y,z)
const mix=(a,b,t)=>a+(b-a)*t
function random(seed=512){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
function limb(points,thick,seed){
 const path=new T.CatmullRomCurve3(points.map(p=>v(...p)))
 const n=points.length*4,sides=9,f=path.computeFrenetFrames(n,false)
 const p=[],c=[],tri=[],rng=random(seed),rib=Array.from({length:sides},()=>.81+rng()*.38)
 const deep=new T.Color('#442b21'),sun=new T.Color('#ac8059'),tmp=new T.Color()
 for(let i=0;i<=n;i++){
  const t=i/n,center=path.getPointAt(t)
  const radius=mix(thick[0],thick[1],Math.pow(t,.84))
  for(let j=0;j<sides;j++){
   const a=j/sides*Math.PI*2,r=radius*rib[j]*(1+.07*Math.sin(i*.9+j*1.2))
   const q=center.clone().addScaledVector(f.normals[i],Math.cos(a)*r).addScaledVector(f.binormals[i],Math.sin(a)*r)
   p.push(q.x,q.y,q.z)
   tmp.copy(deep).lerp(sun,.36+rng()*.34+.17*Math.cos(a+i*.12));c.push(tmp.r,tmp.g,tmp.b)
   if(i<n){const x=i*sides+j,x2=i*sides+(j+1)%sides;tri.push(x,x2,x+sides,x2,x2+sides,x+sides)}
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('color',new T.Float32BufferAttribute(c,3))
 g.setIndex(tri);g.computeVertexNormals()
 return g
}
function treeMaterial(uniform,leaf=false){
 const m=new T.MeshStandardMaterial({color:'#ffffff',vertexColors:!leaf,roughness:leaf?.82:.96,side:T.DoubleSide})
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,uniform)
  s.vertexShader='varying vec3 vWoodLocal;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vWoodLocal = position;
    #ifdef USE_INSTANCING
      vWoodLocal = (instanceMatrix * vec4(position, 1.0)).xyz;
    #endif`)
  s.fragmentShader=`varying vec3 vWoodLocal;
    uniform float uSweep; uniform float uTone; uniform float uPlane;
    `+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 point3 = vWoodLocal;
    float parchment = sin(point3.x*45. + sin(point3.y*12.) + point3.z*29.)*.045
           + sin(point3.y*7. + point3.x*23. + point3.z*13.)*.070;
    outgoingLight *= 1.0 + parchment;
    float plane = point3.x * cos(uPlane) + point3.z * sin(uPlane) + point3.y*.15;
    float region = smoothstep(uSweep-.25, uSweep+.25, plane);
    vec3 grid = abs(fract(point3*3.0-.5)-.5)/max(fwidth(point3*3.), vec3(.01));
    float line = 1.-smoothstep(.28,1.75,min(min(grid.x,grid.y),grid.z));
    float cell = step(.81,fract(sin(dot(floor(point3*3.), vec3(41.7, 78.3, 11.1)))*19257.1));
    vec3 ink = mix(vec3(.024,.24,.38),vec3(.62,.084,.055), step(1.5,uTone));
    vec3 neon = mix(vec3(.17,.84,1.),vec3(1.,.43,.26), step(1.5,uTone));
    float strength = region * step(.5,uTone);
    vec3 inked = outgoingLight*.25 + ink*(.60+.19*cell) + (line*.32+cell*.09)*neon;
    outgoingLight = mix(outgoingLight,inked,strength*.86);
    #include <opaque_fragment>`)
 }
 m.customProgramCacheKey=()=>leaf?'arboretum-leaf-v1':'arboretum-bark-v1'
 return m
}
function buildTree(uniform){
 const r=random(),wood=[],crown=[]
 const push=(pts,s,e)=>wood.push(limb(pts,[s,e],Math.floor(r()*10000)))
 push([[0,-.1,0],[.12,.8,.06],[-.23,2.2,.17],[-.51,3.7,.02],[-.24,5.15,-.24],[.28,6.9,-.42],[.70,8.65,-.16]],.65,.055)
 for(let i=0;i<10;i++){
  const a=i/10*Math.PI*2+r()*.36,d=1.15+r()*.78
  push([[Math.cos(a)*.18,.78,Math.sin(a)*.18],[Math.cos(a)*.72,.19,Math.sin(a)*.69],[Math.cos(a)*d,.04,Math.sin(a)*d]],.21,.017)
 }
 for(let i=0;i<13;i++){
  const a=i*2.399 + r()*.3
  const y=3.15+i*.34
  const spread=mix(3.9,1.36,i/13)*mix(.8,1.16,r())
  const lift=mix(2.70,1.50,i/13)+r()*.51
  const p=(rad,h,ang=a)=>[Math.cos(ang)*rad-.22,h,Math.sin(ang)*rad-.10]
  const end=p(spread,y+lift)
  const main=[p(.15,y),p(spread*.43,y+.45),p(spread*.73,y+lift*.65,a-.11),end]
  push(main,mix(.255,.083,i/13),.026)
  const stem=new T.CatmullRomCurve3(main.map(q=>v(...q)))
  for(let j=0;j<5;j++){
   const side=(j%2?-1:1)*(.21+r()*.37),length=spread*(.56+j*.10)+r()*.28
   const go=p(length,y+lift+(.12+r()*.73),a+side)
   push([stem.getPointAt(.49+j*.07).toArray(),p(length*.84,y+lift*.83,a+side*.56),go],.065,.008)
   crown.push([v(...go),mix(.68,1.13,r())])
  }
  crown.push([v(...end).add(v(0,.39,0)),mix(.84,1.37,r())])
 }
 crown.push([v(.7,9.37,-.11),.91])
 const group=new T.Group()
 const trunk=mergeGeometries(wood)
 wood.forEach(x=>x.dispose())
 group.add(new T.Mesh(trunk,treeMaterial(uniform)))
 const shell=new T.IcosahedronGeometry(1,2)
 const corners=shell.attributes.position, rr=random(214)
 for(let i=0;i<corners.count;i++){
  const x=corners.getX(i),y=corners.getY(i),z=corners.getZ(i)
  const d=1+.10*Math.sin(x*11+y*9+z*24)+.065*Math.cos(z*11+y*19)
  corners.setXYZ(i,x*d,y*d,z*d)
 }
 shell.computeVertexNormals()
 const leaves=new T.InstancedMesh(shell,treeMaterial(uniform,true),crown.length*12)
 const pose=new T.Object3D()
 const colors=['#253f33','#32503a','#486349','#587248','#718651','#8c9157','#5c754a'].map(hex=>new T.Color(hex))
 let count=0
 for(const [center,s] of crown){
  for(let j=0;j<12;j++){
   const th=rr()*Math.PI*2, d=j?s*(.24+rr()*.73):0
   pose.position.copy(center).add(v(Math.cos(th)*d,(rr()-.47)*s*.83,Math.sin(th)*d))
   const w=(j===0?.83:mix(.28,.59,rr()))*s
   pose.scale.set(w*mix(1.1,1.64,rr()),w*mix(.50,.95,rr()),w*mix(.90,1.68,rr()))
   pose.rotation.set(rr()*.81,th,rr()*.36-.18);pose.updateMatrix()
   leaves.setMatrixAt(count,pose.matrix)
   const idx=Math.min(colors.length-1,Math.floor(rr()*5+.75+(pose.position.y-4)*.29))
   leaves.setColorAt(count++,colors[idx])
  }
 }
 leaves.computeBoundingSphere();group.add(leaves)
 // Small leaf sprays break the edges of the crown rather than adding another outline mesh.
 const leafShape=new T.BufferGeometry()
 leafShape.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.52,.37,.09,-.37,.77,.15,0,1,.02,.35,.74,.1,.55,.34,.07,0,.47,.23],3))
 leafShape.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6]);leafShape.computeVertexNormals()
 const sprays=new T.InstancedMesh(leafShape,treeMaterial(uniform,true),crown.length*21)
 count=0
 for(const [center,s] of crown)for(let i=0;i<21;i++){
  const a=rr()*Math.PI*2,d=s*(.49+rr()*.8)
  pose.position.copy(center).add(v(d*Math.cos(a),(rr()-.42)*s*1.06,d*Math.sin(a)))
  pose.scale.setScalar(mix(.12,.32,rr()));pose.rotation.set(rr()*2.5,a,(rr()-.5)*2.3);pose.updateMatrix()
  sprays.setMatrixAt(count,pose.matrix);sprays.setColorAt(count++,colors[2+Math.floor(rr()*5)])
 }
 sprays.computeBoundingSphere();group.add(sprays)
 return group
}
export function mountHubTree(host){
 let renderer
 try{renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'})}
 catch{return null}
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.45))
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.26
 const world=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.1,80)
 camera.position.set(0,7.05,20.6);camera.lookAt(0,4.96,0)
 world.add(new T.HemisphereLight('#e5ebcf','#685137',1.32))
 const light=(color,intensity,at)=>{
  const l=new T.DirectionalLight(color,intensity);l.position.set(...at);world.add(l)
 }
 light('#ffe2ae',3.05,[-4,11,5]);light('#98d5c8',1.43,[5,7,-7]);light('#b2bdc5',.32,[7,2,5])
 const u={uSweep:{value:1},uTone:{value:1},uPlane:{value:.2}}
 const tree=buildTree(u)
 tree.rotation.y=-.19;world.add(tree)
 const rings=new T.Group()
 for(const [r,opacity] of [[1.8,.30],[2.7,.18],[3.58,.12]]){
  const geo=new T.RingGeometry(r,r+.010,90);geo.rotateX(-Math.PI/2)
  rings.add(new T.Mesh(geo,new T.MeshBasicMaterial({color:'#bdbb8d',transparent:true,opacity,side:T.DoubleSide})))
 }
 world.add(rings)
 host.append(renderer.domElement)
 let active=false,visible=true,paused=false,reduced=false,mode='auto',handle=0,last=0,time=0
 function draw(){
  if(!active||!visible||document.hidden||!host.clientWidth)return
  const phase=(time*.046)%1
  u.uTone.value=mode==='heat'?2:mode==='scan'?1:mode==='auto'?(phase>.57?2:1):0
  u.uSweep.value=mode==='auto'?1.67+Math.cos(phase*Math.PI*4)*1.29:1.85
  u.uPlane.value=.25+Math.sin(time*.19)*.46
  host.dataset.scan=u.uTone.value===2?'heat':u.uTone.value===1?'scan':'off'
  renderer.render(world,camera)
  host.dataset.render='webgl'
  host.dataset.treeAngle=tree.rotation.y.toFixed(4)
 }
 function tick(now){
  handle=0
  if(!shouldRotate(active,visible&&!document.hidden,paused,reduced))return
  if(last&&now-last<32){handle=requestAnimationFrame(tick);return}
  const dt=last?Math.min(.087,(now-last)/1000):0;last=now
  time+=dt;tree.rotation.y+=dt*.20
  draw();handle=requestAnimationFrame(tick)
 }
 function refresh(){
  if(handle)cancelAnimationFrame(handle);handle=0;last=0
  draw()
  if(shouldRotate(active,visible&&!document.hidden,paused,reduced))handle=requestAnimationFrame(tick)
 }
 function resize(){
  const width=host.clientWidth,height=host.clientHeight
  if(!width||!height)return
  renderer.setSize(width,height,false)
  camera.aspect=width/height
  camera.position.z=width/height<1.02?22.4:20.6
  camera.lookAt(0,4.96,0);camera.updateProjectionMatrix();draw()
 }
 const ro=new ResizeObserver(resize)
 ro.observe(host);resize()
 const visibility=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;refresh()})
 visibility.observe(host)
 document.addEventListener('visibilitychange',refresh)
 renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();host.dataset.render='static';visible=false;refresh()})
 renderer.domElement.addEventListener('webglcontextrestored',()=>{visible=true;resize();refresh()})
 return {
  state(on,hold,reduce){active=on;paused=hold;reduced=reduce;resize();refresh()},
  tone(next){mode=next;draw()}
 }
}
