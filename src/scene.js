import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {cell,plot} from './model.js'

const mesh=(g,m)=>new T.Mesh(g,m)
const solid=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.88,...extra})
const flat=(color,extra={})=>new T.MeshBasicMaterial({color,...extra})
const rnd=i=>{const f=Math.sin(i*487.218+12.48)*43758.5453;return f-Math.floor(f)}
function shape(rings){
 const draw=(path,ring)=>{ring.forEach(([x,z],i)=>i===0?path.moveTo(x,-z):path.lineTo(x,-z));path.closePath();return path}
 const s=draw(new T.Shape(),rings[0]);s.holes=rings.slice(1).map(r=>draw(new T.Path(),r));return s
}
function polygon(rings,y){
 const g=new T.ShapeGeometry(shape(rings));g.rotateX(-Math.PI/2);g.translate(0,y,0);return g
}
function layer(root,gs,m,shadows=false){
 if(!gs.length)return
 const g=mergeGeometries(gs,false)
 if(!g)throw new Error('Could not merge city layer')
 gs.forEach(x=>x.dispose())
 const o=mesh(g,m);o.castShadow=shadows;o.receiveShadow=true;root.add(o);return o
}
export function createScene(el,data){
 const world=new T.Scene(), camera=new T.OrthographicCamera(-300,300,200,-200,1,2800)
 world.fog=new T.Fog('#a5ac88',650,1500)
 const state={buildings:true,trees:true,canopy:true,observed:true,proposal:true};const groupsByLayer={};let active=true
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15
 renderer.domElement.setAttribute('aria-label','3D buildings, streets and public trees in Carlton')
 el.append(renderer.domElement)
 const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.18
 controls.minZoom=.48;controls.maxZoom=4;controls.maxPolarAngle=1.43;controls.target.set(0,0,-17)
 const sun=new T.DirectionalLight('#ffe1a2',2.3);sun.position.set(-250,410,-170);world.add(sun,new T.HemisphereLight('#d9f8ff','#79864b',2.45))
 sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);Object.assign(sun.shadow.camera,{left:-220,right:220,top:220,bottom:-220,near:10,far:1150})
 sun.shadow.bias=-.00025;sun.shadow.normalBias=.32
 const ground=mesh(new T.BoxGeometry(565,10,565),solid('#697e5a'));ground.position.y=-5;ground.receiveShadow=true;world.add(ground)
 const darkground=mesh(new T.BoxGeometry(577,8,577),solid('#2c4940'));darkground.position.y=-13;world.add(darkground)
 const plaza=polygon([plot],.35)
 const m=mesh(plaza,solid('#80a65c'));m.receiveShadow=true;world.add(m)
 layer(world,data.roads.map(b=>polygon(b.rings,.24)),solid('#505653'))
 const oldCanopy=new T.Group();world.add(oldCanopy);groupsByLayer.canopy=oldCanopy
 layer(oldCanopy,data.canopy.map(b=>polygon(b.rings,.39)),solid('#73935e',{transparent:true,opacity:.57,depthWrite:false}))
 const outline=[...plot,plot[0]].map(([x,z])=>new T.Vector3(x,.6,z))
 const l=new T.Line(new T.BufferGeometry().setFromPoints(outline),new T.LineDashedMaterial({color:'#f5ffc6',dashSize:2,gapSize:1.3,transparent:true,opacity:.92}));l.computeLineDistances();world.add(l)
 const palettes=['#b99d7b','#ad7966','#889b91','#bdb4a4','#a0aaa1','#c9ae89']
 const groups=palettes.map(()=>[]), tops=palettes.map(()=>[]), buildingLayer=new T.Group(), facade=[];world.add(buildingLayer);groupsByLayer.buildings=buildingLayer
 data.buildings.forEach((b,i)=>{
  const ix=Math.floor(rnd(i)*palettes.length), height=b.h
  const g=new T.ExtrudeGeometry(shape(b.rings),{depth:height,bevelEnabled:false,steps:1,curveSegments:1})
  g.rotateX(-Math.PI/2);g.translate(0,.30+b.y,0);groups[ix].push(g)
  tops[ix].push(polygon(b.rings,.318+b.y+height))
  if(b.y>10||height<3||Math.abs(b.rings[0][0][0])>175||Math.abs(b.rings[0][0][1])>173)return
  // Decorative window marks following the real polygon perimeter. Not observed data.
  const shell=b.rings[0]
  for(let j=1;j<shell.length;j++){
   const [ax,az]=shell[j-1],[bx,bz]=shell[j], len=Math.hypot(bx-ax,bz-az)
   if(len<5||len>55)continue
   for(let h=1.9;h<Math.min(height-0.65,25);h+=3.15){
    const y=h+b.y+.3
    for(let x=2;x<len-1.2;x+=3.25){
     const t=x/len,u=(x+0.95)/len
     const px=ax+(bx-ax)*t,pz=az+(bz-az)*t,qx=ax+(bx-ax)*u,qz=az+(bz-az)*u
     const ox=(bz-az)/len*.065,oz=-(bx-ax)/len*.065
     facade.push(px+ox,y,pz+oz,qx+ox,y,qz+oz,px-ox,y,pz-oz,qx-ox,y,qz-oz)
    }
   }
  }
 })
 palettes.forEach((c,i)=>{
  layer(buildingLayer,groups[i],solid(c),true)
  layer(buildingLayer,tops[i],solid(new T.Color(c).multiplyScalar(.68)))
 })
 const detail=new T.BufferGeometry();detail.setAttribute('position',new T.Float32BufferAttribute(facade,3));buildingLayer.add(new T.LineSegments(detail,new T.LineBasicMaterial({color:'#344944',transparent:true,opacity:.65})))
 const cityLayer=new T.Group();cityLayer.visible=false;world.add(cityLayer)
 let architecture=false
 function installArchitecture(city){
  const byTone=[[],[],[],[]], edges=[], glass=[]
  const materials=['#d1c2a9','#aab8b8','#e2dcce','#c0a48c']
  for(const b of city.buildings){
   const g=new T.ExtrudeGeometry(shape(b.rings),{depth:b.h,bevelEnabled:false,steps:1,curveSegments:1})
   g.rotateX(-Math.PI/2);g.translate(0,b.y+.3,0)
   const seed=[...String(b.id)].reduce((n,c)=>(31*n+c.charCodeAt(0))>>>0,0)
   byTone[seed%byTone.length].push(g)
   const outline=new T.EdgesGeometry(g,28)
   for(const coordinate of outline.attributes.position.array)edges.push(coordinate)
   outline.dispose()
   // Illustrative façade rhythm only. No effect on geospatial geometry or shade.
   if(b.h<2.8||b.y+b.h<3||Math.hypot(...b.rings[0][0])>235)continue
   const ring=b.rings[0]
   const winding=Math.sign(ring.slice(1).reduce((sum,[x,z],i)=>sum+ring[i][0]*z-x*ring[i][1],0))
   for(let j=1;j<ring.length;j++){
    const [x,z]=ring[j-1],dx=ring[j][0]-x,dz=ring[j][1]-z,len=Math.hypot(dx,dz)
    if(len<4.2)continue
    const ux=dx/len,uz=dz/len,ox=uz*winding*.03,oz=-ux*winding*.03
    const bays=Math.min(20,Math.floor(len/2.8)), pitch=len/(bays+1)
    for(let f=1.15;f+1.1<b.h;f+=3.05){
     const lo=b.y+.3+f, hi=lo+1.1
     if(lo<.6)continue
     for(let slot=1;slot<=bays;slot++){
      const a=slot*pitch-.54,c=slot*pitch+.54, ax=x+ux*a+ox,az=z+uz*a+oz,cx=x+ux*c+ox,cz=z+uz*c+oz
      glass.push(ax,lo,az,cx,lo,cz,cx,hi,cz,ax,lo,az,cx,hi,cz,ax,hi,az)
     }
    }
   }
  }
  byTone.forEach((gs,i)=>layer(cityLayer,gs,solid(materials[i]),true))
  const lines=new T.BufferGeometry();lines.setAttribute('position',new T.Float32BufferAttribute(edges,3))
  const glazing=new T.BufferGeometry();glazing.setAttribute('position',new T.Float32BufferAttribute(glass,3))
  cityLayer.add(mesh(glazing,flat('#365761',{side:T.DoubleSide,transparent:true,opacity:.52,depthWrite:false})))
  cityLayer.add(new T.LineSegments(lines,new T.LineBasicMaterial({color:'#22343b',transparent:true,opacity:.24})))
  el.dataset.architectureFeatures=city.buildings.length
 }
 function syncLayers(){
  buildingLayer.visible=!architecture&&state.buildings
  cityLayer.visible=architecture&&state.buildings
  oldCanopy.visible=!architecture&&state.canopy
  if(groupsByLayer.observed)groupsByLayer.observed.visible=!architecture&&state.observed
  if(groupsByLayer.newShade)groupsByLayer.newShade.visible=!architecture
 }
 const treeGeom=new T.IcosahedronGeometry(1,1), trunkGeom=new T.CylinderGeometry(.65,1,1,6)
 const dummy=new T.Object3D()
 const foliage=['#578043','#72964a','#426d49','#85a257','#5b8e59']
 function trees(items,proposed){
  const group=new T.Group()
  if(!items.length)return group
  const crowns=new T.InstancedMesh(treeGeom,solid('#ffffff'),items.length*3)
  const trunks=new T.InstancedMesh(trunkGeom,solid('#594e39'),items.length)
  items.forEach((t,i)=>{
   const [x,z]=t.p, size=proposed?t.profile.radius:(Number.isFinite(t.dbh)?T.MathUtils.clamp(1.1+t.dbh*.038,1.4,4.2):2.2)
   const h=proposed?t.profile.height:Math.max(3.4,size*2.1)
   dummy.position.set(x,h*.29,z);dummy.rotation.set(0,0,0);dummy.scale.set(size*.11,h*.57,size*.11);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix)
   for(let j=0;j<3;j++){
    const a=rnd(i*3+j)*Math.PI*2
    dummy.position.set(x+Math.cos(a)*size*.33,h*(.66+(.10*j)),z+Math.sin(a)*size*.33)
    dummy.rotation.set(a*.34,a*.7,a*.13);dummy.scale.set(size*(.76-j*.10),h*(.29-j*.025),size*(.69-j*.07));dummy.updateMatrix()
    crowns.setMatrixAt(i*3+j,dummy.matrix);crowns.setColorAt(i*3+j,new T.Color(proposed?['#d8ff68','#9bdb3b','#b8ee46'][j]:foliage[Math.floor(rnd(i*3+j+25)*foliage.length)]))
   }
  })
  crowns.castShadow=true;crowns.receiveShadow=true;trunks.castShadow=true;group.add(trunks,crowns);return group
 }
 const forest=trees(data.trees,false);groupsByLayer.trees=forest;world.add(forest)
 let result=null, last=null, frames=0
 function update(study,p,s){
  if(result){world.remove(result);result.traverse(o=>{if(o.isMesh){if(o.geometry!==treeGeom&&o.geometry!==trunkGeom)o.geometry.dispose();o.material.dispose()}})}
  result=new T.Group();const proposal=trees(p.picks,true);proposal.visible=state.proposal;result.add(proposal);groupsByLayer.proposal=proposal;groupsByLayer.observed=null;groupsByLayer.newShade=null;world.add(result)
  if(s.altitude>0){
   const a=Math.sin(s.altitude), h=Math.cos(s.altitude)
   sun.position.set(-s.dx*h*550,a*550,-s.dz*h*550);sun.intensity=1.65+1.1*a
  }else sun.intensity=.04
  const dots=[['observed',study.shaded.map((v,i)=>v?i:-1).filter(i=>i>=0),'#426992',.52],['proposal',Array.from(p.covered),'#d4fc55',.84]]
  for(const [key,indices,color,opacity] of dots){
   if(!indices.length)continue
   const g=new T.PlaneGeometry(cell*.88,cell*.88);g.rotateX(-Math.PI/2)
   const o=new T.InstancedMesh(g,flat(color,{transparent:true,opacity,depthWrite:false}),indices.length)
   indices.forEach((index,i)=>{const [x,z]=study.points[index];dummy.position.set(x,.49,z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix)})
   o.renderOrder=2;if(key==='proposal'){proposal.add(o);groupsByLayer.newShade=o}else{groupsByLayer.observed=o;o.visible=state.observed;result.add(o)}
  }
  syncLayers();renderer.shadowMap.needsUpdate=true
  last=null
 }
 function view(name){
  controls.target.set(0,0,-22);camera.zoom=name==='top'?1.55:name==='park'?3.8:1.11
  camera.position.set(...(name==='top'?[0,540,-21.9]:name==='park'?[110,54,147]:[320,275,385]))
  camera.updateProjectionMatrix();controls.update();last=null
 }
 function resize(){
  const {width,height}=el.getBoundingClientRect();if(!width||!height)return;const ratio=width/height, scale=ratio<1?300:210
  camera.left=-scale*ratio;camera.right=scale*ratio;camera.top=scale;camera.bottom=-scale;camera.updateProjectionMatrix()
  renderer.setSize(width,height,false);last=null
 }
 new ResizeObserver(resize).observe(el);view('orbit');resize()
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
 renderer.setAnimationLoop(()=>{
  if(!active)return
  controls.update()
  const key=camera.matrixWorld.elements.join(',')+'|'+camera.zoom
  if(last!==key){renderer.render(world,camera);frames++;el.dataset.frames=frames;last=key}
 })
 function focus([x,z]){
  camera.zoom=3.8;controls.target.set(x,3,z);camera.position.set(x+70,48,z+82)
  camera.updateProjectionMatrix();controls.update();last=null
 }
 return {update,view,focus,installArchitecture,setArchitecture(on){architecture=on;syncLayers();renderer.shadowMap.needsUpdate=true;last=null},setActive(on){active=on;if(on){resize();last=null}},setLayer(key,on){state[key]=on;if(groupsByLayer[key])groupsByLayer[key].visible=on;syncLayers();renderer.shadowMap.needsUpdate=true;last=null}}
}
