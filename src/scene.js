import {planeStudyEnabled} from './lygon-plane.js'
import {proposedGrove} from './proposed-grove.js'
import {cityPaint,paintVisible} from './city-paint.js'
import {groundDetails} from './ground-details.js'
import {visibleInventory} from './street-geometry.js'
import {streetMarkings} from './street-markings.js'
import {inventoryLoss,instanceVisibility} from './canopy-display.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {cell,plot} from './model.js'
import {heatBin,heatKey} from './report-data.js'
import {roofFor} from './roof.js'
import {disposeTransientLayer} from './scene-resources.js'
import {streetscape,detailedForest,roadInventory} from './street-detail.js'
import {sceneLife,withWind,grassGustMaterial} from './scene-life.js'
import {detailGlass,daylightProbe} from './city-finishes.js'
import {loadSculptKit,placeSculptKit} from './sculpt-kit.js'
import {chooseWindow,frontDepth,mouldingOrigin} from './sculpt-spec.js'
import {wallUV,trimDepth,facadeFinishes,facadeFinishIndex,facadeCourses,architectureLawn} from './city-finishes-spec.js'
import {motionMode} from './scene-motion.js'
import {cityFill} from './scene-lighting.js'
import {buildWalkSpace,isWalkDrag,walkingDelta,streetDrag,lookAngles,scrollLook,touchPair} from './city-walk.js'
import {dioramaKit,markWallBase,groundedMasonry} from './diorama-materials.js'

const mesh=(g,m)=>new T.Mesh(g,m)
const solid=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.88,...extra})
const flat=(color,extra={})=>new T.MeshBasicMaterial({color,...extra})
function paintTexture(width,height,paint){
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height
 paint(canvas.getContext('2d'))
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace
 return texture
}
function aggregateTexture(){
 const map=paintTexture(64,64,ctx=>{
  const pixels=ctx.createImageData(64,64)
  for(let i=0;i<4096;i++){
   const shade=Math.round(174+rnd(i+700)*77)
   pixels.data.set([shade,shade,shade,255],i*4)
  }
  ctx.putImageData(pixels,0,0)
 })
 map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(.45,.45);map.anisotropy=4
 return map
}
const rnd=i=>{const f=Math.sin(i*487.218+12.48)*43758.5453;return f-Math.floor(f)}
function shape(rings){
 const draw=(path,ring)=>{ring.forEach(([x,z],i)=>i===0?path.moveTo(x,-z):path.lineTo(x,-z));path.closePath();return path}
 const s=draw(new T.Shape(),rings[0]);s.holes=rings.slice(1).map(r=>draw(new T.Path(),r));return s
}
function polygon(rings,y){
 const g=new T.ShapeGeometry(shape(rings));g.rotateX(-Math.PI/2);g.translate(0,y,0);return g
}
const factsSentence=(street,ground)=>`${street.racks} mapped bike racks · ${ground.grates} grates with recorded dimensions · snapshot ${ground.source.retrieved}.`
function layer(root,gs,m,shadows=false){
 if(!gs.length)return
 const g=mergeGeometries(gs,false)
 if(!g)throw new Error('Could not merge city layer')
 gs.forEach(x=>x.dispose())
 const o=mesh(g,m);o.castShadow=shadows;o.receiveShadow=true;root.add(o);return o
}
export async function createScene(el,data,onStreet=()=>{}){
 let sculptKit=null
 try{sculptKit=await loadSculptKit()}catch(error){console.warn('Sculpture layer unavailable; using the standard facade.',error)}
 const world=new T.Scene(), mapCamera=new T.OrthographicCamera(-300,300,200,-200,1,2800)
 const streetCamera=new T.PerspectiveCamera(56,1,.25,1300)
 const sky=paintTexture(8,128,ctx=>{
  const gradient=ctx.createLinearGradient(0,0,0,128)
  gradient.addColorStop(0,'#88aec2');gradient.addColorStop(.5,'#c6d7da');gradient.addColorStop(1,'#dfdfce')
  ctx.fillStyle=gradient;ctx.fillRect(0,0,8,128)
 })
 let camera=mapCamera
 world.fog=new T.Fog('#9db5bc',640,1470)
 const state={buildings:true,trees:true,canopy:true,observed:true,proposal:true,labels:false};const groupsByLayer={};let active=true
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
 renderer.localClippingEnabled=true
 let daylight=null
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15
 renderer.domElement.setAttribute('aria-label','3D buildings, streets and public trees in Carlton')
 renderer.domElement.tabIndex=0
 renderer.domElement.setAttribute('aria-describedby','city-walk-hint')
 el.append(renderer.domElement)
 const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.18
 controls.minZoom=.48;controls.maxZoom=4;controls.maxPolarAngle=1.43;controls.target.set(0,0,-17)
 const sun=new T.DirectionalLight('#ffe4bc',2.3);sun.position.set(-250,410,-170)
 const skyFill=new T.HemisphereLight('#e3f3ff','#829078',1.90);world.add(sun,skyFill)
 sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);Object.assign(sun.shadow.camera,{left:-220,right:220,top:220,bottom:-220,near:10,far:1150})
 sun.shadow.bias=-.00025;sun.shadow.normalBias=.32
 const ground=mesh(new T.BoxGeometry(565,10,565),solid('#b3a487'));ground.position.y=-5;ground.receiveShadow=true;world.add(ground)
 const darkground=mesh(new T.BoxGeometry(577,8,577),solid('#65534a'));darkground.position.y=-13;world.add(darkground)
 const plaza=polygon([plot],.35)
 const m=mesh(plaza,solid('#80a65c'));m.receiveShadow=true;world.add(m)
 const baseRoad=solid('#505653'), asphalt=solid('#4d4e4a',{map:aggregateTexture(),roughness:1})
 const streets=layer(world,data.roads.map(b=>polygon(b.rings,.24)),baseRoad)
 const paint=cityPaint()
 paint.apply(ground,'street')
 let paintedMaterials=true
 let lossMask=null, hiddenInventory=new Set()
 const livingClock={time:{value:0},strength:{value:0}}
 let street,groundDetail,refinedForest,architectGrass,life,finishes
 let windEnabled=false,lifeTime=0,motionFrames=0,renderedAt=0,lastTick=0,previousMode=''

 function installStreet(){
  if(street)return
  finishes=dioramaKit();el.dataset.dioramaSurfaces=String(Object.keys(finishes).length)
  street=streetscape(finishes);street.group.visible=false;world.add(street.group)
  const details=streetMarkings(roadInventory);street.group.add(details.group);street.presentation=details.group
  el.dataset.streetMarkings=details.count;el.dataset.signalSites=details.sites
  groundDetail=groundDetails(roadInventory);street.group.add(groundDetail.group)
  paint.apply(street.group,'street')
  el.dataset.grates=groundDetail.grates;el.dataset.streetLabels=groundDetail.streetLabels
  const note=el.closest('.mission-stage')?.querySelector('#field-inventory-count')
  if(note)note.textContent=factsSentence(street,groundDetail)
  const coverage=el.closest('.mission-stage')?.querySelector('#city-tree-coverage')
  const hidden=data.trees.length-registeredStreetTrees.length
  if(coverage)coverage.textContent=`${registeredStreetTrees.length} of ${data.trees.length} registry trees displayed. ${hidden} road-layer conflicts hidden only in this view; their registry records are kept.`
  refinedForest=detailedForest(registeredStreetTrees,mat=>withWind(mat,livingClock,'crown'),{study:planeStudyEnabled(location.search)})
  life=sceneLife(livingClock);life.group.visible=false;world.add(life.group)
  el.dataset.grassBlades=String(life.grass);el.dataset.scenicBirds=String(life.birds)
  el.dataset.scenicFlocks=String(life.flocks);el.dataset.scenicEmbers=String(life.embers);el.dataset.looseGrass=String(life.loose)

  refinedForest.visible=false;world.add(refinedForest)
  paint.apply(refinedForest,'foliage')
  refinedForest.setHiddenInventory(hiddenInventory)
  architectGrass=grassGustMaterial(solid(architectureLawn,finishes.grass),livingClock)
  el.dataset.streetFootpaths=street.polygons
  el.dataset.streetKerbs=street.kerbs
  el.dataset.streetPiazza=String(street.plaza)
  el.dataset.treeFormGroups=refinedForest.treeFormGroups
  el.dataset.treeFormMatched=refinedForest.treeFormMatched
  el.dataset.streetTrees=registeredStreetTrees.length
  el.dataset.streetFurniture=String(street.furniture)
  el.dataset.roadRecords=roadInventory.records
  el.dataset.medianTrees=roadInventory.medianTrees.length
  el.dataset.unmatchedRoadTrees=data.trees.length-registeredStreetTrees.length
 }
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
 const cityLayer=new T.Group(),sculptLayer=new T.Group();cityLayer.visible=false;cityLayer.add(sculptLayer);world.add(cityLayer)
 const grid=new T.GridHelper(576,48,'#366f86','#244b61')
 grid.position.y=.13;grid.material.transparent=true;grid.material.opacity=.58;grid.visible=false;world.add(grid)
 const saved=new WeakMap()
 const surveyShell=['#183348','#22475c','#285970','#32667c'].map(color=>flat(color,{side:T.DoubleSide}))
 const surveyEdge=new T.LineBasicMaterial({color:'#6de5f8',transparent:true,opacity:.62})
 const surveyGround=flat('#0c1d30'),surveyPlaza=flat('#163946'),surveyRoad=flat('#1b3247')
 let architecture=false,holographic=false,masked=false,thermalGroup=null,walkSpace=null
 function installArchitecture(city){
  installStreet();life.setBuildings(city.buildings);walkSpace=buildWalkSpace(city.buildings)
  if(!daylight)daylight=daylightProbe(renderer)
  const placements={};let detailSlots=0
  const byTone=facadeFinishes.map(()=>[]), courses=byTone.map(()=>[]), gables=byTone.map(()=>[]), roofSurfaces=byTone.map(()=>[]), roofCaps=byTone.map(()=>[]), edges=[], ridges=[], glazing=[[],[],[]], trim=[], sills=[], frontage=[], storefront=[], canvas=[[],[],[]], rails=[], deepFrames=[], cornice=[], kick=[], roofMetal=[], shopMedallions=[], rainPipes=[]
  const surface=(positions,walls=false)=>{
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   const uv=[]
   g.computeVertexNormals()
   const normals=g.attributes.normal
   for(let i=0;i<positions.length;i+=3){
    const j=i/3
    if(walls)uv.push(...wallUV(positions.slice(i,i+3),[normals.getX(j),normals.getY(j),normals.getZ(j)]))
    else uv.push(positions[i],positions[i+2])
   }
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return g
  }
  const quad=(buffer,a,b,c,d)=>buffer.push(...a,...b,...c,...a,...c,...d)
  const addRooftopBox=(x,y,z,sx,sy,sz)=>{
   const source=new T.BoxGeometry(sx,sy,sz).translate(x,y+sy/2,z)
   const box=source.toNonIndexed();source.dispose()
   for(const n of box.attributes.position.array)roofMetal.push(n)
   box.dispose()
  }
  let sloped=0
  for(const b of city.buildings){
   const form=roofFor(b), base=b.y+.3, wallHeight=form?.eave??b.h
   const g=new T.ExtrudeGeometry(shape(b.rings),{depth:wallHeight,bevelEnabled:false,steps:1,curveSegments:1})
   g.rotateX(-Math.PI/2);g.translate(0,base,0)
   const seed=[...String(b.id)].reduce((n,c)=>(31*n+c.charCodeAt(0))>>>0,0)
   const index=facadeFinishIndex(seed), spec=facadeFinishes[index]
   // The extrusion's default UVs are in shape coordinates, before city rotation.
   // Use metre-scale coordinates on each wall, with a separate top projection.
   const pos=g.attributes.position, normals=g.attributes.normal, uv=g.attributes.uv
   for(let n=0;n<pos.count;n++){
    const x=pos.getX(n),y=pos.getY(n),z=pos.getZ(n)
    const coord=Math.abs(normals.getY(n))>.5?[x,z]:wallUV([x,y,z],[normals.getX(n),0,normals.getZ(n)])
    uv.setXY(n,...coord)
   }
   markWallBase(g,base)
   byTone[index].push(g)
   if(form){
    sloped++
    for(const face of form.faces){
     const [a,b,c]=face
     const up=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])
     for(const [x,y,z] of up>=0?face:[a,c,b])roofSurfaces[index].push(x,y+base,z)
    }
    for(const face of form.walls)for(const [x,y,z] of face)gables[index].push(x,y+base,z)
    for(const [a,b] of form.ridges)ridges.push(a[0],a[1]+base+.016,a[2],b[0],b[1]+base+.016,b[2])
   }
   if(!form)roofCaps[index].push(polygon(b.rings,base+wallHeight+.021))
   if(form&&seed%3!==0&&wallHeight>4.4){
    // A ridge midpoint locates a small masonry chimney on the silhouette.
    const ridge=form.ridges.find(([a,b])=>Math.hypot(a[0]-b[0],a[2]-b[2])>2.4)
    if(ridge){
     const [a,b]=ridge,t=.29+.10*(seed%4), x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t
     if(Math.hypot(x,z)<190){
      const y=base+a[1]+(b[1]-a[1])*t-.24
      addRooftopBox(x,y,z,.53,1.18,.64)
      addRooftopBox(x,y+1.05,z,.64,.16,.75)
     }
    }
   }
   const outline=new T.EdgesGeometry(g,28)
   for(const coordinate of outline.attributes.position.array)edges.push(coordinate)
   outline.dispose()
   // Illustrative façade assemblies. Nothing here enters the analytical model.
   if(wallHeight<2.65||b.y+b.h<3||Math.max(...b.rings[0][0].map(Math.abs))>285)continue
   const ring=b.rings[0], tower=b.h>16
   const winding=Math.sign(ring.slice(1).reduce((sum,[x,z],i)=>sum+ring[i][0]*z-x*ring[i][1],0))
   for(let j=1;j<ring.length;j++){
    const [x,z]=ring[j-1],dx=ring[j][0]-x,dz=ring[j][1]-z,len=Math.hypot(dx,dz)
    if(len<3.5)continue
    const ux=dx/len,uz=dz/len,nx=uz*winding,nz=-ux*winding
    const point=(s,y,d)=>[x+ux*s+nx*d,y,z+uz*s+nz*d]
    const bays=Math.min(28,Math.max(1,Math.floor(len/(tower?2.1:2.7)))), pitch=len/(bays+.6)
    const half=Math.min(pitch*.32,tower?.83:.67)
    const storey=tower?3.25:3.0, opening=tower?1.58:1.36
    const close=Math.hypot(x,z)<132
    const sculptEdge=sculptKit&&Math.hypot(x+dx*.5-13,z+dz*.5+18)<105
    const insert=(type,center,y,sx,sy,sz)=>{
     const [px,pz]=mouldingOrigin(x,z,ux,uz,nx,nz,center)
     ;(placements[type]??=[]).push({x:px,y,z:pz,yaw:Math.atan2(nx,nz),sx,sy,sz})
     detailSlots++
    }
    const market=close&&b.y<1.8&&wallHeight>4.3&&wallHeight<15&&len>5.5
       && Math.abs(x)>36 && Math.abs(z+22)<74 && nx*x<-.55*Math.abs(x)
    const pane=(out,aa,bb,y1,y2,d)=>quad(out,point(aa,y1,d),point(bb,y1,d),point(bb,y2,d),point(aa,y2,d))
    const reveal=trimDepth(close,tower)
    const boxBand=(out,a,b,y1,y2,at,edge)=>{
     pane(out,a,b,y1,y2,edge)
     quad(out,point(a,y2,at),point(b,y2,at),point(b,y2,edge),point(a,y2,edge))
     quad(out,point(a,y1,edge),point(b,y1,edge),point(b,y1,at),point(a,y1,at))
    }
    if(close){
     const cap=base+wallHeight
     if(!form&&wallHeight>4.5&&len>5.5){
      // Finished raised parapet, distinct from the solid extruded footprint.
      const lip=tower?.085:.14
      pane(cornice,.04,len-.04,cap-.07,cap+.24,lip)
      quad(cornice,point(.04,cap+.24,-.16),point(len-.04,cap+.24,-.16),point(len-.04,cap+.24,lip),point(.04,cap+.24,lip))
      pane(deepFrames,.04,len-.04,cap+.02,cap+.24,-.16)
     }
     // Small front-door and recessed sill pockets at street level, non-analytical.
     if(!market&&!tower&&b.y<.6&&len>4.8&&wallHeight>3.8&&j%2===1){
      const door=Math.min(len-1.15,1.1+seed%3*.48)
      pane(storefront,door-.49,door+.49,base+.07,base+2.22,.045)
      boxBand(cornice,door-.62,door+.62,base+2.22,base+2.35,.04,.14)
      boxBand(trim,door-.59,door-.49,base+.09,base+2.29,.025,.12)
      boxBand(trim,door+.49,door+.59,base+.09,base+2.29,.025,.12)
     }
     const lip=tower?.11:.24
     boxBand(cornice,.035,len-.035,cap-.255,cap-.11,.008,lip)
     if(!tower&&wallHeight>5.7)boxBand(cornice,.05,len-.05,cap-.60,cap-.53,.008,lip*.55)
     if(b.y<.5)boxBand(kick,.03,len-.03,base+.02,base+.29,.01,.065)
    }
    if(!market&&len>=5){
     // Short raised bands, between (not across) the fenestration.
     for(const [lo,hi,d] of facadeCourses(close,spec.surface,wallHeight,storey,opening))
      boxBand(courses[index],.05,len-.05,base+lo,base+hi,.016,d)
    }
    if(close&&!tower&&b.y<.7&&wallHeight>4.8&&len>4.7&&j%2===1){
     const mid=Math.min(1.08,len*.16)
     boxBand(rainPipes,mid-.085,mid+.085,base+.12,base+wallHeight-.19,.007,.16)
     for(let h=base+1.18;h<base+wallHeight-.25;h+=2.2)
      boxBand(rainPipes,mid-.126,mid+.126,h,h+.055,.013,.178)
    }
    if(market){
     const top=base+2.35, low=base+.23, start=.37,end=len-.37, pieces=Math.min(18,Math.max(4,Math.ceil(len/.65)))
     pane(frontage,start,end,low,top+.37,.09)
     pane(frontage,start-.14,end+.14,top+.5,top+.68,.20)
     for(let i=0;i<bays;i++){
      const a=(i+.30)*pitch,b=Math.min(end,a+pitch*.68)
      if(b-a<.3)continue
      const entrance=sculptEdge&&!tower&&i%3===0
      if(entrance)insert('shop_portal',(a+b)/2,low-.02,b-a,top-low-.06,1.7)
      else pane(storefront,a,b,low+(i%3===0?.04:.35),top-.13,.108)
      if(sculptEdge&&!tower)insert('heritage_pier',a-.16,low-.01,1.15,top-low+.26,1.4)
      pane(frontage,a+.07,a+.115,low+.05,top-.11,.13)
      pane(frontage,(a+b)/2-.025,(a+b)/2+.025,low+.07,top-.11,.13)
      boxBand(frontage,a+.035,b-.02,top-.40,top-.33,.085,.15)
      boxBand(shopMedallions,a+.045,b-.025,low+.04,low+.18,.085,.16)
      if(entrance&&b-a>.75){
       for(const [off,y] of [[.20,low+.7],[.21,low+.73]])
        boxBand(shopMedallions,b-off-.035,b-off+.035,y,y+.082,.07,.176)
      }
     }
     const d=Math.min(1.23, .55+len*.05)
     for(let i=0;i<pieces;i++){
      const a=start+(end-start)*i/pieces,b=start+(end-start)*(i+1)/pieces
      const tone=i%3===1?0:1+seed%2
      quad(canvas[tone],point(a,top+.27,.06),point(b,top+.27,.06),point(b,top+.02,d),point(a,top+.02,d))
      pane(canvas[tone],a,b,top-.11,top+.02,d)
     }
     if(wallHeight>5.9&&seed%3!==2){
      const y=base+3.44, d=.63
      quad(sills,point(start,y,.035),point(end,y,.035),point(end,y,d),point(start,y,d))
      pane(rails,start,end,y+.62,y+.68,d)
      for(let i=0;i<=Math.min(33,Math.ceil(len/.36));i++){
       const p=start+(end-start)*i/Math.min(33,Math.ceil(len/.36))
       pane(rails,p-.016,p+.016,y+.035,y+.62,d)
      }
     }
    }
    if(close&&b.y<3.5&&wallHeight>4){
     const y=Math.max(.38,base+.16)
     quad(sills,point(0,y,.014),point(len,y,.014),point(len,y+.22,.042),point(0,y+.22,.042))
    }
    for(let f=1.04;f+opening+.18<wallHeight;f+=storey){
     const lo=base+f, hi=lo+opening
     if(lo<.4)continue
     for(let slot=0;slot<bays;slot++){
      const c=(slot+.8)*pitch,a=c-half,b=c+half
      if(market&&lo<base+2.31)continue
      if(sculptEdge&&detailSlots<1150&&f<13){
       insert(chooseWindow(tower,seed),c,lo-.10,2*half+.14,opening+.27,frontDepth(tower))
       continue
      }
      const paneTone=(seed+slot*7+j*11+Math.round(f*3))%3
      pane(glazing[paneTone],a,b,lo,hi,.038)
      if(!close)continue
      const frame=tower?.074:.093
      const shell=.082+reveal*.67
      if(reveal>0){
       for(const side of [a,b])quad(deepFrames,point(side,lo,.040),point(side,hi,.040),
         point(side,hi,shell),point(side,lo,shell))
       quad(deepFrames,point(a,hi,.040),point(b,hi,.040),point(b,hi,shell),point(a,hi,shell))
       boxBand(cornice,a-frame,b+frame,hi,hi+frame,.040,shell)
      }
      pane(trim,a-frame,a,lo-frame,hi+frame,.082)
      pane(trim,b,b+frame,lo-frame,hi+frame,.082)
      pane(trim,a,b,lo-frame,lo,.082)
      pane(trim,a,b,hi,hi+frame,.082)
      if(tower||slot%2===0)pane(trim,c-.028,c+.028,lo,hi,.07)
      const lip=.16
      quad(sills,point(a-.12,lo-.11,.029),point(b+.12,lo-.11,.029),point(b+.12,lo-.11,lip),point(a-.12,lo-.11,lip))
      pane(sills,a-.12,b+.12,lo-.19,lo-.11,lip)
     }
    }
   }
  }
  const add=(positions,material,shadows=false,walls=false)=>{
   if(!positions.length)return
   const o=mesh(surface(positions,walls),material);o.castShadow=shadows;o.receiveShadow=true;cityLayer.add(o)
  }
  const roofKit=[finishes.tile,finishes.zinc]
  byTone.forEach((gs,i)=>{
   const spec=facadeFinishes[i], masonry=finishes[({concrete:'stone',limestone:'stone',paving:'stone'})[spec.surface]??spec.surface]
   const pitched=roofKit[spec.metal?1:0]
   layer(cityLayer,gs,groundedMasonry(solid(spec.wall,masonry)),true)
   add(gables[i],solid(spec.wall,{...masonry,side:T.DoubleSide}),true,true)
   add(roofSurfaces[i],solid(spec.roof,pitched),true)
   layer(cityLayer,roofCaps[i],solid(spec.roof,{...finishes.paving,roughness:.95}))
   if(spec.accent)add(courses[i],solid(spec.accent,{side:T.DoubleSide,roughness:.88}),true)
  })
  el.dataset.facadeFinishes=String(byTone.filter(g=>g.length>0).length)
  el.dataset.facadeBandTriangles=String(courses.reduce((n,g)=>n+g.length,0)/9)
  for(let i=0;i<glazing.length;i++)add(glazing[i],detailGlass(['#344953','#536d7d','#7492a2'][i]))
  add(roofMetal,solid('#885444',{roughness:.95}),true)
  el.dataset.rooftopDetails=String(roofMetal.length/108)
  add(trim,solid('#f7e6c8',{side:T.DoubleSide}))
  add(sills,solid('#bda88f',{side:T.DoubleSide}))
  add(deepFrames,solid('#76675b',{side:T.DoubleSide}))
  add(cornice,solid('#ebcc9f',{side:T.DoubleSide}))
  add(kick,solid('#77736b',{...finishes.paving,side:T.DoubleSide}),false,true)
  add(frontage,solid('#443d35',{side:T.DoubleSide}))
  add(shopMedallions,solid('#be9561',{side:T.DoubleSide,metalness:.25,roughness:.51}))
  add(rainPipes,solid('#705956',{side:T.DoubleSide,roughness:.65}))
  add(storefront,detailGlass('#35484c'))
  add(rails,solid('#4c4740',{side:T.DoubleSide,metalness:.28,roughness:.54}))
  el.dataset.architecturalRelief=String((deepFrames.length+cornice.length+kick.length)/9)
  const fabric=['#f1d2a1','#527d75','#ba6858']
  canvas.forEach((p,i)=>add(p,solid(fabric[i],{side:T.DoubleSide}),true))
  el.dataset.streetFacadeTriangles=(frontage.length+storefront.length+rails.length+canvas.flat().length)/9
  for(const [line,color,opacity] of [[edges,'#374044',.16],[ridges,'#373233',.7]]){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(line,3))
   cityLayer.add(new T.LineSegments(g,new T.LineBasicMaterial({color,transparent:true,opacity})))
  }
  el.dataset.sculptedModules=String(placeSculptKit(sculptLayer,sculptKit,placements))
  paint.apply(cityLayer,'city')
  paint.apply(sculptLayer,'city')
  el.dataset.sculptSource=sculptKit?'Blender glTF':'basic'
  el.dataset.architectureFeatures=city.buildings.length
  el.dataset.slopedRoofs=sloped
  syncLayers()
 }
 function syncGroundLabels(){
  if(!groundDetail)return
  groundDetail.labels.visible=architecture&&state.labels&&!holographic&&!thermalGroup&&['orbit','top'].includes(el.dataset.camera)
  el.dataset.streetNames=String(groundDetail.labels.visible)
 }
 function syncLighting(){
  syncGroundLabels()
  paint.mix.value=paintVisible({enabled:paintedMaterials,architecture,holographic,analytical:Boolean(thermalGroup),camera:el.dataset.camera})?1:0
  const brushCrowns=Boolean(paint.mix.value&&refinedForest)
  if(el.dataset.brushCrowns!==(brushCrowns?'on':'off')){
   refinedForest?.setPainted(brushCrowns)
   renderer.shadowMap.needsUpdate=true
  }
  el.dataset.brushCrowns=brushCrowns?'on':'off'
  el.dataset.brushCrownBatches=String(refinedForest?.paintedCrownBatches??0)
  el.dataset.planeSpecimen=refinedForest?.specimen?.visible?refinedForest.specimen.userData.id:''
  el.dataset.cityPaint=paint.mix.value?'on':'off'
  skyFill.intensity=cityFill({architecture,holographic,analytical:Boolean(thermalGroup),camera:el.dataset.camera})
  // Warm pigment in direct light; a cool bounce keeps shaded crowns legible.
  sun.color.set(brushCrowns?'#ffdab0':'#ffe4bc')
  sun.intensity=brushCrowns?3.03:2.3
  if(brushCrowns)skyFill.intensity*=.84
  const bias=brushCrowns?.155:.32
  if(sun.shadow.normalBias!==bias){sun.shadow.normalBias=bias;renderer.shadowMap.needsUpdate=true}
  skyFill.color.set(brushCrowns?'#e5eeff':'#e3f3ff')
  skyFill.groundColor.set(brushCrowns?'#8b7897':'#829078')
  renderer.toneMappingExposure=architecture&&!holographic&&!thermalGroup?1.29:1.15
  el.dataset.cityFill=String(skyFill.intensity)
 }
 function syncLayers(){
  buildingLayer.visible=!architecture&&state.buildings
  cityLayer.visible=architecture&&state.buildings
  const holo=architecture&&holographic
  grid.visible=holo
  sculptLayer.visible=architecture&&!holo
  world.environment=architecture&&!holo?daylight?.texture??null:null
  world.environmentIntensity=.47
  if(street){street.group.visible=architecture;street.setSurvey(holo);street.presentation.visible=!holo;groundDetail.group.visible=!holo}
  el.dataset.roadSurvey=architecture&&street?(holo?'holographic':'mapped'):'off'
  if(refinedForest)refinedForest.visible=architecture&&state.trees
  forest.visible=!(architecture&&refinedForest)&&state.trees
  for(const node of [ground,m,...cityLayer.children]){
   if(!node.material)continue
   if(!saved.has(node))saved.set(node,node.material)
   if(!holo){node.material=saved.get(node);continue}
   node.material=node===ground?surveyGround:node===m?surveyPlaza:
    node.isLineSegments?surveyEdge:surveyShell[(node.id%surveyShell.length)]
  }
  m.material=holo?surveyPlaza:architecture&&architectGrass?architectGrass:saved.get(m)
  if(streets){
   streets.visible=!architecture||!street
   streets.material=holo?surveyRoad:architecture?asphalt:baseRoad
  }
  syncLighting()
  el.dataset.holo=String(holo)
  syncNavigation()
  oldCanopy.visible=!architecture&&state.canopy&&!masked
  if(groupsByLayer.observed)groupsByLayer.observed.visible=!architecture&&state.observed
  if(groupsByLayer.newShade)groupsByLayer.newShade.visible=!architecture
 }
 const treeGeom=new T.IcosahedronGeometry(1,1), trunkGeom=new T.CylinderGeometry(.65,1,1,6)
 const sharedTreeGeometry=new Set([treeGeom,trunkGeom])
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
  crowns.castShadow=true;crowns.receiveShadow=true;trunks.castShadow=true;group.add(trunks,crowns)
  if(!proposed){
   const trunksVisible=instanceVisibility(trunks,items.map(t=>t.id))
   const crownsVisible=instanceVisibility(crowns,items.flatMap(t=>[t.id,t.id,t.id]))
   group.setHiddenInventory=hidden=>{trunksVisible(hidden);crownsVisible(hidden)}
  }
  return group
 }
 const registeredStreetTrees=visibleInventory(data.trees,roadInventory)
 const forest=trees(registeredStreetTrees,false);groupsByLayer.trees=forest;world.add(forest)
 let result=null, last=null, frames=0
 function update(study,p,s,thermal=null){
  const mask=thermal?.lossScenario??null
  if(mask!==lossMask){
   lossMask=mask;hiddenInventory=inventoryLoss(data.trees,mask)
   forest.setHiddenInventory?.(hiddenInventory)
   refinedForest?.setHiddenInventory(hiddenInventory)
  }
  masked=Boolean(mask?.removed)
  el.dataset.canopyExperiment=masked?'inventory-preview':'off'
  el.dataset.hiddenInventoryTrees=String(hiddenInventory.size)
  if(thermalGroup){disposeTransientLayer(thermalGroup,sharedTreeGeometry);thermalGroup=null}
  if(result)disposeTransientLayer(result,sharedTreeGeometry)
  result=new T.Group()
  const taxa=p.picks.length>0&&p.picks.every(tree=>tree.species)
  const proposal=taxa?proposedGrove(p.picks):trees(p.picks,true)
  el.dataset.proposedSites=JSON.stringify(taxa?proposal.children.map(tree=>({
   site:tree.userData.siteId,species:tree.userData.species,p:[tree.position.x,tree.position.z]
  })):[])
  proposal.visible=state.proposal;result.add(proposal);groupsByLayer.proposal=proposal;groupsByLayer.observed=null;groupsByLayer.newShade=null;world.add(result)
  if(s.altitude>0){
   const a=Math.sin(s.altitude), h=Math.cos(s.altitude)
   sun.position.set(-s.dx*h*550,a*550,-s.dz*h*550);sun.intensity=1.65+1.1*a
  }else sun.intensity=.04
  if(thermal?.points.length){
   const bands=heatKey.map(([color])=>new T.Color(color))
   const [less,neutral,more]=['#54d7ee','#344b58','#f48b66'].map(c=>new T.Color(c))
   const geometry=new T.PlaneGeometry(1.94,1.94);geometry.rotateX(-Math.PI/2)
   thermalGroup=new T.InstancedMesh(geometry,flat('#ffffff',{transparent:true,opacity:.83,depthWrite:false}),thermal.points.length)
   thermal.points.forEach(([x,z],i)=>{
    const v=thermal.grid[i], bounded=(v,a,b)=>T.MathUtils.clamp((v-a)/(b-a),0,1)
    const c=thermal.kind==='removed'?new T.Color('#f6b852'):thermal.kind==='delta'?neutral.clone().lerp(v<0?less:more,bounded(Math.abs(v),0,4)):bands[heatBin(v)]
    dummy.position.set(x,.58,z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();thermalGroup.setMatrixAt(i,dummy.matrix);thermalGroup.setColorAt(i,c)
   })
   thermalGroup.renderOrder=3;world.add(thermalGroup)
  }
  const dots=thermal?[]:[['observed',study.shaded.map((v,i)=>v?i:-1).filter(i=>i>=0),'#426992',.52],['proposal',Array.from(p.covered),'#d4fc55',.84]]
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
 function chooseCamera(next){
  if(next===camera)return
  camera=next;controls.object=next
  controls.minDistance=2;controls.maxDistance=600
 }
 function view(name){
  if(el.dataset.treeStudy){delete el.dataset.treeStudy;refinedForest?.setSpecimenFoliage(true);renderer.shadowMap.needsUpdate=true}
  stopWalk()
  const low=architecture&&['street','lygon'].includes(name)
  chooseCamera(low?streetCamera:mapCamera)
  if(low&&name==='lygon'){controls.target.set(73,3.65,-31);camera.position.set(52.2,2.01,14.9)}
  else if(low){controls.target.set(48,3.65,-35);camera.position.set(1.9,2.12,-6.8)}
  else{
   controls.target.set(0,0,-22);camera.zoom=name==='top'?1.55:name==='park'?3.8:1.11
   camera.position.set(...(name==='top'?[0,540,-21.9]:name==='park'?[110,54,147]:[320,275,385]))
  }
  controls.maxPolarAngle=low?1.66:1.43
  el.dataset.camera=name;syncLighting();syncNavigation()
  camera.updateProjectionMatrix();controls.update();last=null
 }
 function resize(){
  const {width,height}=el.getBoundingClientRect();if(!width||!height)return;const ratio=width/height,scale=ratio<1?300:210
  mapCamera.left=-scale*ratio;mapCamera.right=scale*ratio;mapCamera.top=scale;mapCamera.bottom=-scale;mapCamera.updateProjectionMatrix()
  streetCamera.aspect=ratio;streetCamera.updateProjectionMatrix()
  renderer.setSize(width,height,false);last=null
 }
 const canvasEl=renderer.domElement, ray=new T.Raycaster(), plane=new T.Plane(new T.Vector3(0,1,0),-.32)
 const mobile=new Map(), calmWalk=matchMedia('(prefers-reduced-motion: reduce)')
 const feet=new T.Vector3(), deltaCamera=new T.Vector3(),poseDirection=new T.Vector3()
 const marker=mesh(new T.RingGeometry(.40,.56,36),flat('#adfff1',{side:T.DoubleSide,transparent:true,opacity:.95,depthWrite:false}))
 marker.rotation.x=-Math.PI/2;marker.visible=false;marker.renderOrder=4;world.add(marker)
 const originalLeft=controls.mouseButtons.LEFT,originalRight=controls.mouseButtons.RIGHT,originalOne=controls.touches.ONE,originalTwo=controls.touches.TWO
 let gesture=null,pair=null,route=null,previousWalkTick=0,invertDrag=false
 const canWalk=()=>Boolean(architecture&&!holographic&&walkSpace)
 function syncNavigation(){
  const enabled=canWalk()
  el.dataset.walkMode=enabled?(camera===streetCamera?'street':'overview'):'off'
  el.dataset.paintedSky=String(Boolean(architecture&&!holographic))
  canvasEl.tabIndex=enabled?0:-1
  controls.mouseButtons.LEFT=enabled?null:originalLeft
  controls.mouseButtons.RIGHT=enabled?null:originalRight
  controls.touches.ONE=enabled?null:originalOne
  controls.touches.TWO=enabled?null:originalTwo
  controls.enabled=!enabled||camera!==streetCamera
  world.background=camera===streetCamera&&el.dataset.paintedSky!=='true'?sky:null
  if(!enabled){gesture=null;pair=null;mobile.clear();stopWalk()}
  updateWalkPose()
 }
 function stopWalk(){
  route=null;marker.visible=false;previousWalkTick=0
  el.dataset.walkStatus='idle'
 }
 function groundAt(x,y){
  const r=canvasEl.getBoundingClientRect()
  if(!r.width||!r.height||x<r.left||y<r.top||x>r.right||y>r.bottom)return null
  ray.setFromCamera({x:2*(x-r.left)/r.width-1,y:1-2*(y-r.top)/r.height},camera)
  return ray.ray.intersectPlane(plane,new T.Vector3())
 }
 function inspectProposal(x,y){
  const proposal=groupsByLayer.proposal
  if(!proposal?.visible||!proposal.children.some(n=>n.userData.siteId)||!groundAt(x,y))return false
  world.updateMatrixWorld(true)
  const hits=ray.intersectObjects(proposal.children.filter(n=>n.userData.siteId),true)
  const hit=hits[0]?.object
  let node=hit
  while(node&&node!==proposal&&!node.userData.siteId)node=node.parent
  if(!node?.userData.siteId)return false
  el.dispatchEvent(new CustomEvent('verdantiq-site-inspect',{detail:node.userData.siteId}))
  return true
 }
 function translate(dx,dz){
  deltaCamera.set(dx,0,dz);camera.position.add(deltaCamera);controls.target.add(deltaCamera);last=null
  updateWalkPose()
 }
 function slide(dx,dz){
  const start=[camera.position.x,camera.position.z], destination=[start[0]+dx,start[1]+dz]
  if(walkSpace.line(start,destination)){translate(dx,dz);return}
  if(dx&&walkSpace.line(start,[destination[0],start[1]]))translate(dx,0)
  else if(dz&&walkSpace.line(start,[start[0],destination[1]]))translate(0,dz)
 }
 function moveAlong(time){
  if(!route)return
  const dt=previousWalkTick?Math.min(.08,(time-previousWalkTick)/1000):0;previousWalkTick=time
  let left=route.speed*dt
  while(route.cursor<route.path.length){
   const [x,z]=route.path[route.cursor],dx=x-camera.position.x,dz=z-camera.position.z,d=Math.hypot(dx,dz)
   if(d>left){if(left>0)translate(dx*left/d,dz*left/d);return}
   translate(dx,dz);left-=d;route.cursor++
  }
  stopWalk();el.dataset.walkStatus='arrived';last=null
 }
 function goAt(px,py){
  stopWalk()
  const hit=groundAt(px,py)
  if(!hit){last=null;return}
  const end=[hit.x,hit.z]
  if(!walkSpace.open(end)){el.dataset.walkStatus='blocked';last=null;return}
  if(camera!==streetCamera){
   camera.getWorldDirection(feet);feet.y=0;feet.normalize()
   if(feet.lengthSq()<.01)feet.set(0,0,-1)
   view('street')
   translate(end[0]-camera.position.x,end[1]-camera.position.z)
   controls.target.copy(camera.position).addScaledVector(feet,10);controls.target.y+=.14
   controls.update();updateWalkPose();onStreet();el.dataset.walkStatus='arrived'
   return
  }
  const current=[camera.position.x,camera.position.z],start=walkSpace.nearest(current)
  if(!start||Math.hypot(...end.map((v,i)=>v-start[i]))<.18){last=null;return}
  const path=walkSpace.route(start,end)
  if(!path){el.dataset.walkStatus='blocked';last=null;return}
  if(start!==current)translate(start[0]-current[0],start[1]-current[1])
  if(calmWalk.matches){translate(end[0]-start[0],end[1]-start[1]);el.dataset.walkStatus='arrived';return}
  let length=0,from=start
  for(const p of path){length+=Math.hypot(p[0]-from[0],p[1]-from[1]);from=p}
  route={path,cursor:0,speed:Math.max(3.8,length/4.7)}
  marker.position.set(end[0],.45,end[1]);marker.visible=true
  el.dataset.walkStatus='moving';last=null
 }
 function updateWalkPose(){
  if(!canWalk())return
  poseDirection.copy(controls.target).sub(camera.position)
  el.dataset.walkPoint=[camera.position.x,camera.position.z].map(v=>v.toFixed(3)).join(',')
  el.dataset.walkHeading=Math.atan2(poseDirection.x,-poseDirection.z).toFixed(5)
 }
 function look(dx,dy){
  if(!dx&&!dy)return
  feet.copy(controls.target).sub(camera.position)
  if(camera===streetCamera){
   const angles=lookAngles(Math.atan2(feet.x,-feet.z),Math.atan2(feet.y,Math.hypot(feet.x,feet.z)),dx,dy)
   const {yaw,pitch}=angles,dist=Math.max(2,feet.length()),h=Math.cos(pitch)*dist
   controls.target.copy(camera.position).add(feet.set(Math.sin(yaw)*h,Math.sin(pitch)*dist,-Math.cos(yaw)*h))
  }else{
   const orbit=new T.Spherical().setFromVector3(feet.negate())
   orbit.theta-=dx*.006
   orbit.phi=T.MathUtils.clamp(orbit.phi-dy*.005,.035,1.43)
   camera.position.copy(controls.target).add(feet.setFromSpherical(orbit))
  }
  controls.update();camera.updateMatrixWorld();updateWalkPose();last=null
 }
 const pointerPoint=e=>({x:e.clientX,y:e.clientY})
 canvasEl.addEventListener('pointerdown',e=>{
  if(!canWalk()||e.button!==0&&e.button!==2)return
  stopWalk();last=null
  canvasEl.setPointerCapture(e.pointerId)
  if(e.pointerType==='touch'){
   mobile.set(e.pointerId,pointerPoint(e))
   if(mobile.size>1){gesture=null;pair=mobile.size===2?touchPair([...mobile.values()]):null;return}
  }
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,look:e.button===2||e.shiftKey||e.altKey,drag:false}
  canvasEl.focus({preventScroll:true})
 })
 canvasEl.addEventListener('pointermove',e=>{
  if(!canWalk())return
  if(mobile.has(e.pointerId)){
   mobile.set(e.pointerId,pointerPoint(e))
   if(mobile.size===2){
    const next=touchPair([...mobile.values()])
    if(pair){
     look(next.x-pair.x,next.y-pair.y)
     if(camera!==streetCamera&&pair.distance>4&&next.distance>4){
      camera.zoom=T.MathUtils.clamp(camera.zoom*(next.distance/pair.distance),controls.minZoom,controls.maxZoom)
      camera.updateProjectionMatrix();last=null
     }
     el.dataset.walkStatus='looking'
    }
    pair=next;return
   }
  }
  if(!gesture||gesture.id!==e.pointerId)return
  if(!gesture.drag&&!isWalkDrag(e.clientX-gesture.startX,e.clientY-gesture.startY,e.pointerType==='touch'))return
  gesture.drag=true
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y
  if(gesture.look)look(dx,dy)
  else if(camera===streetCamera){camera.getWorldDirection(feet);slide(...streetDrag(dx,dy,[feet.x,feet.z],invertDrag))}
  else{
   const a=groundAt(gesture.x,gesture.y),b=groundAt(e.clientX,e.clientY)
   if(a&&b)translate(T.MathUtils.clamp(a.x-b.x,-240-controls.target.x,240-controls.target.x),T.MathUtils.clamp(a.z-b.z,-240-controls.target.z,240-controls.target.z))
  }
  gesture.x=e.clientX;gesture.y=e.clientY
  el.dataset.walkStatus=gesture.look?'looking':'dragging'
 })
 function finishPointer(e,tap){
  if(mobile.delete(e.pointerId)&&pair){
   pair=mobile.size===2?touchPair([...mobile.values()]):null
   el.dataset.walkStatus='idle'
  }
  if(!gesture||gesture.id!==e.pointerId)return
  const g=gesture;gesture=null
  if(canWalk()&&tap&&!g.drag&&!g.look&&!isWalkDrag(e.clientX-g.startX,e.clientY-g.startY,e.pointerType==='touch')){
   if(!inspectProposal(e.clientX,e.clientY))goAt(e.clientX,e.clientY)
  }
  else if(g.drag)el.dataset.walkStatus='idle'
 }
 canvasEl.addEventListener('pointerup',e=>finishPointer(e,true))
 for(const event of ['pointercancel','lostpointercapture'])canvasEl.addEventListener(event,e=>finishPointer(e,false))
 canvasEl.addEventListener('wheel',e=>{
  if(!canWalk())return
  const dx=scrollLook(e)
  if(dx===null)return
  e.preventDefault();e.stopImmediatePropagation();stopWalk()
  look(T.MathUtils.clamp(dx,-72,72),0)
 },{capture:true,passive:false})
 canvasEl.addEventListener('contextmenu',e=>{if(canWalk())e.preventDefault()})
 canvasEl.addEventListener('keydown',e=>{
  if(!canWalk())return
  if(e.key==='Escape'){stopWalk();last=null;return}
  const dir=({w:[0,1],s:[0,-1],a:[-1,0],d:[1,0],arrowup:[0,1],arrowdown:[0,-1],arrowleft:[-1,0],arrowright:[1,0]})[e.key.toLowerCase()]
  if(!dir)return
  e.preventDefault();stopWalk()
  if(camera!==streetCamera){view('street');onStreet()}
  camera.getWorldDirection(feet);slide(...walkingDelta(dir[0]*1.15,dir[1]*1.15,[feet.x,feet.z]))
 })
 if(planeStudyEnabled(location.search)){
  el.addEventListener('plane-study',({detail})=>{
   const p=refinedForest?.specimen?.position
   const shot=({front:[-3,11.1],side:[-10.7,-2.1],back:[3.8,-11.1]})[detail?.angle]
   if(!architecture||!p||!shot)return
   view('street')
   refinedForest.setSpecimenFoliage(detail.foliage!==false)
   camera.position.set(p.x+shot[0],3.1,p.z+shot[1])
   controls.target.set(p.x,4.1,p.z)
   controls.update()
   el.dataset.treeStudy=detail.angle+(detail.foliage===false?'-branches':'-foliage')
   renderer.shadowMap.needsUpdate=true;last=null
  })
 }
  new ResizeObserver(resize).observe(el);view('orbit');resize()
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
 renderer.setAnimationLoop(time=>{
  const mode=motionMode({architecture,holographic,active:active&&!document.hidden,camera:el.dataset.camera,
   analytical:Boolean(thermalGroup),enabled:windEnabled})
  const changed=mode!==previousMode
  if(changed){el.dataset.sceneMotion=mode;previousMode=mode;last=null}
  if(!active||document.hidden){previousWalkTick=0;return}
  moveAlong(time);controls.update()
  const key=camera.matrixWorld.elements.join(',')+'|'+camera.zoom
  const animate=mode==='animated'
  // Leave compositor time on slower GPUs rather than drawing at every frame boundary.
  const cadence=Math.max(40,Math.min(250,(time-lastTick)*1.75))
  lastTick=time
  if(last!==key||(animate&&time-renderedAt>=cadence)){
   if(animate){lifeTime+=changed?0:Math.min(.22,Math.max(0,(time-renderedAt)/1000));el.dataset.motionFrames=String(++motionFrames)}
   life?.update(lifeTime,mode,el.dataset.camera,renderer.getPixelRatio(),Boolean(lossMask&&architecture&&!holographic))
   renderer.render(world,camera);frames++;el.dataset.frames=frames;last=key;renderedAt=time
  }
 })
 function focus([x,z]){
  stopWalk()
  chooseCamera(mapCamera);controls.maxPolarAngle=1.43;el.dataset.camera='candidate';syncLighting();syncNavigation()
  camera.zoom=3.8;controls.target.set(x,3,z);camera.position.set(x+70,48,z+82)
  camera.updateProjectionMatrix();controls.update();last=null
 }
 return {update,view,focus,installArchitecture,setPainted(on){paintedMaterials=on;syncLighting();last=null},setDragInverted(on){invertDrag=Boolean(on);el.dataset.dragForward=invertDrag?'up':'down'},setWind(on){windEnabled=on;last=null},setHolo(on){holographic=on;syncLayers();last=null},setArchitecture(on){architecture=on;syncLayers();renderer.shadowMap.needsUpdate=true;last=null},setActive(on){active=on;if(on){resize();last=null}else stopWalk()},setLayer(key,on){state[key]=on;if(groupsByLayer[key])groupsByLayer[key].visible=on;syncLayers();renderer.shadowMap.needsUpdate=true;last=null}}
}
