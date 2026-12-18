import {createPlaneSpecimen,isPlaneSpecimen} from './lygon-plane.js'
import {createBrushCrown,finishBrushCrown} from './brush-crown.js'
import {instanceVisibility} from './canopy-display.js'
import {treeForm,treeForms,treeVisualSeed} from './tree-forms.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import paths from '../eco/footpaths.json'
import roads from '../data/carlton-road-surfaces.json'
import furniture from '../data/carlton-street-furniture.json'

export const roadInventory=roads

// This layer is deliberately display-only. The path outlines are municipal;
// furniture, kerb profiles, surface treatments and crown form are illustrative.
const seedFloat=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)}
const standard=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.91,...extra})
const box=new T.BoxGeometry(1,1,1)
const unitBranch=new T.CylinderGeometry(.39,1,1,8,5)
const barkVerts=unitBranch.attributes.position
for(let i=0;i<barkVerts.count;i++){
 const x=barkVerts.getX(i),y=barkVerts.getY(i),z=barkVerts.getZ(i),a=Math.atan2(z,x)
 const t=y+.5, bow=Math.sin(Math.PI*t)
 const taper=1+.095*Math.cos(a*3+t*4)+.055*Math.sin(a*5-t*9)
 barkVerts.setXYZ(i,x*taper+bow*.13,y,z*taper-bow*.18)
}
unitBranch.computeVertexNormals()
function carveCrown(detail,mult){
 const g=new T.IcosahedronGeometry(1,detail)
 const p=g.attributes.position,n=g.attributes.normal
 const f=(x,y,z)=>1+mult*(.10*Math.sin(x*13+z*9)*Math.cos(y*12-z*8)+.042*Math.sin(x*34+y*17+z*24))
 const normal=new T.Vector3(),r=new T.Vector3(),grad=new T.Vector3(), d=.002
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),w=f(x,y,z)
  r.set(x,y,z);grad.set((f(x+d,y,z)-f(x-d,y,z))/(2*d),
   (f(x,y+d,z)-f(x,y-d,z))/(2*d),(f(x,y,z+d)-f(x,y,z-d))/(2*d))
  grad.addScaledVector(r,-grad.dot(r))
  normal.copy(r).addScaledVector(grad,-.38/w).normalize()
  p.setXYZ(i,x*w,y*w,z*w);n.setXYZ(i,normal.x,normal.y,normal.z)
 }
 return g
}
const unitCrown=carveCrown(4,1)
const twigCrown=carveCrown(2,.72)
const leafSpray=new T.SphereGeometry(1,5,4)
const sprayPos=leafSpray.attributes.position
for(let i=0;i<sprayPos.count;i++){
 const x=sprayPos.getX(i),y=sprayPos.getY(i),z=sprayPos.getZ(i)
 const wobble=1+.2*Math.sin(x*11+y*8+z*7)
 sprayPos.setXYZ(i,x*wobble,y*wobble,z*wobble)
}
leafSpray.computeVertexNormals()

const pointIn=(p,ring)=>{
 let inside=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [x,z]=ring[i],[a,b]=ring[j]
  if((z>p[1])!==(b>p[1])&&p[0]<x+(a-x)*(p[1]-z)/(b-z))inside=!inside
 }
 return inside
}
const ringBounds=ring=>{
 const x=ring.map(p=>p[0]),z=ring.map(p=>p[1])
 return [Math.min(...x),Math.max(...x),Math.min(...z),Math.max(...z)]
}
// Locate the near-circular, publicly mapped pedestrian area within Argyle Square.
const plazaPath=paths.polygons.find(([ring])=>{
 const [x0,x1,z0,z1]=ringBounds(ring)
 return ring.length>55&&x0>-10&&x1<15&&z0>-23&&z1<0
})
function displayTexture(fn,size=128){
 const c=document.createElement('canvas');c.width=c.height=size
 fn(c.getContext('2d'),size)
 const t=new T.CanvasTexture(c)
 t.colorSpace=T.SRGBColorSpace
 t.wrapS=t.wrapT=T.RepeatWrapping
 t.anisotropy=4
 return t
}
function paving(){
 const tex=displayTexture((ctx,s)=>{
  ctx.fillStyle='#66605b';ctx.fillRect(0,0,s,s)
  for(let row=0;row<8;row++)for(let col=-1;col<8;col++){
   const x=col*24+row%2*12,y=row*16,k=Math.floor(173+seedFloat(row*20+col)*50)
   ctx.fillStyle=`rgb(${k},${k-4},${k-8})`;ctx.fillRect(x+1,y+1,23,15)
   ctx.fillStyle='rgba(255,255,255,.10)';ctx.fillRect(x+1,y+1,22,1)
  }
  for(let i=0;i<5200;i++){
   const light=seedFloat(i*8)>0.5
   ctx.fillStyle=light?'rgba(255,255,255,.13)':'rgba(0,0,0,.12)'
   ctx.fillRect(seedFloat(i*11)*s,seedFloat(i*17)*s,1,1)
  }
 })
 tex.repeat.set(.56,.56)
 return tex
}
export function grassDetail(){
 const t=displayTexture((ctx,s)=>{
  ctx.fillStyle='#d9dfcb';ctx.fillRect(0,0,s,s)
  for(let i=0;i<9000;i++){
   const k=seedFloat(i*13),x=seedFloat(i*7)*s,z=seedFloat(i*11)*s
   ctx.fillStyle=k<.40?'rgba(30,61,24,.13)':'rgba(255,255,234,.16)'
   ctx.fillRect(x,z,k<.3?2:1,k>.62?2:1)
  }
  const pixels=ctx.getImageData(0,0,s,s)
  for(let y=0;y<s;y++)for(let x=0;x<s;x++){
   const f=1+.035*Math.sin(x/s*4*Math.PI)+.046*Math.sin((x*3+y*5)/s*2*Math.PI)+.046*Math.cos(y/s*6*Math.PI)
   for(let k=0;k<3;k++)pixels.data[(y*s+x)*4+k]*=f
  }
  ctx.putImageData(pixels,0,0)
 })
 t.repeat.set(.23,.23)
 return t
}
function leafDetail(){
 return displayTexture((ctx,s)=>{
  ctx.fillStyle='#dfe3bb';ctx.fillRect(0,0,s,s)
  for(let i=0;i<6600;i++){
   const k=seedFloat(i*19)
   ctx.fillStyle=k>.55?'rgba(245,255,220,.24)':'rgba(40,53,29,.28)'
   const x=seedFloat(i*17)*s,y=seedFloat(i*23)*s
   ctx.fillRect(x,y,k>.55?3:1,k>.76?3:1)
  }
 })
}
function makePolygon(rings,y){
 const draw=(p,r)=>{r.forEach(([x,z],i)=>i?p.lineTo(x,-z):p.moveTo(x,-z));p.closePath();return p}
 const shape=draw(new T.Shape(),rings[0]);shape.holes=rings.slice(1).map(r=>draw(new T.Path(),r))
 const geo=new T.ShapeGeometry(shape);geo.rotateX(-Math.PI/2);geo.translate(0,y,0)
 return geo
}
function stitch(root,items,material,shadows=false){
 if(!items.length)return
 const geo=mergeGeometries(items,false);items.forEach(x=>x.dispose())
 if(!geo)return
 const m=new T.Mesh(geo,material);m.castShadow=shadows;m.receiveShadow=true;root.add(m)
 return m
}
function instances(root,geom,items,mat,shadow=false){
 if(!items.length)return
 const batch=new T.InstancedMesh(geom,mat,items.length), pose=new T.Object3D()
 items.forEach(({p,s,q,c},i)=>{
  pose.position.set(...p);pose.scale.set(...s);pose.rotation.set(0,0,0)
  if(q instanceof T.Quaternion)pose.quaternion.copy(q)
  else if(q)pose.rotation.set(...q)
  pose.updateMatrix();batch.setMatrixAt(i,pose.matrix)
  if(c)batch.setColorAt(i,new T.Color(c))
 })
 batch.computeBoundingSphere();batch.castShadow=shadow;batch.receiveShadow=true;root.add(batch)
 return batch
}
function civicFurniture(root,parkPaths){
 const wood=[],metal=[],stone=[],posts=[],foliage=[],liners=[],racks=[]
 const edges=paths.polygons.flatMap(([ring])=>ring.slice(1).map((end,i)=>[ring[i],end]))
 const nearEdge=(x,z)=>{
  let d=36,yaw=0
  for(const [[a,b],[c,e]] of edges){
   const dx=c-a,dz=e-b,n=dx*dx+dz*dz
   if(n<.35)continue
   const t=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/n,0,1)
   const q=(x-a-t*dx)**2+(z-b-t*dz)**2
   if(q<d){d=q;yaw=-Math.atan2(dz,dx)}
  }
  return yaw
 }
 const inside=(x,z,rings)=>pointIn([x,z],rings[0])&&!rings.slice(1).some(r=>pointIn([x,z],r))
 furniture.features.forEach(([id,type,x,z,double])=>{
  const park=x>-43&&x<43&&z>-73&&z<27
  const inPaths=park&&parkPaths.some(r=>inside(x,z,r))
  const y=inPaths?.392:park?.351:.288
  const yaw=nearEdge(x,z),c=Math.cos(yaw),s=Math.sin(yaw)
  const part=(out,a,b,h,w,l,d,col)=>out.push({p:[x+c*a+s*b,y+h,z-s*a+c*b],s:[w,l,d],q:[0,yaw,0],c:col})
  if(type==='seat'){
   const frame='#565b57',slat=Number(id)%4===0?'#a27956':'#96704d'
   for(const a of [-.57,.57]){
    part(metal,a,0,.22,.076,.44,double?.48:.32,frame)
    part(metal,a,.17,.58,.066,.69,.069,frame)
   }
   for(let k=0;k<5;k++)part(wood,0,-.22+k*.102,.46,1.68,.058,.092,slat)
   for(let k=0;k<3;k++){
    part(wood,0,.18,.62+k*.092,1.68,.073,.039,slat)
    if(double)part(wood,0,-.18,.62+k*.092,1.68,.073,.039,slat)
   }
  }else if(type==='bin'){
   part(posts,0,0,.46,.28,.90,.28,'#4d5555')
   part(posts,0,0,.92,.29,.07,.29,'#747774')
   part(liners,0,-.238,.80,.29,.12,.022,'#202624')
  }else if(type==='bollard'){
   part(posts,0,0,.45,.075,.9,.075,'#4e5357')
   part(posts,0,0,.79,.079,.047,.079,'#cec6a6')
  }else if(type==='planter'){
   part(stone,0,0,.25,.87,.50,.76,'#a69880')
   part(wood,0,0,.51,.87,.055,.76,'#756553')
   for(let k=0;k<5;k++)part(foliage,(k-2)*.13,Math.sin(k*.9)*.15,.68+(k%3)*.08,.23,.37,.24,k%2?'#627a49':'#7b8d54')
  }else if(type==='fountain'){
   part(posts,0,0,.48,.105,.95,.105,'#879197')
   part(posts,0,-.07,.98,.186,.10,.17,'#a4adae')
  }else if(type==='rack'){
   part(racks,0,0,.015,1,1,1,'#91999d')
   for(const a of [-.24,.24])part(metal,a,0,.02,.11,.036,.11,'#6b7276')
  }else if(type==='picnic'){
   part(wood,0,0,.72,1.45,.07,.69,'#977551')
   for(const b of [-.58,.58])part(wood,0,b,.47,1.45,.065,.25,'#977551')
  }
 })
 const matte=standard('#ffffff'),alloy=standard('#ffffff',{roughness:.46,metalness:.29})
 const tube=new T.CylinderGeometry(1,1,1,10)
 const hoop=new T.CatmullRomCurve3([[-.24,0,0],[-.24,.36,0],[-.235,.54,0],[-.17,.64,0],[0,.67,0],[.17,.64,0],[.235,.54,0],[.24,.36,0],[.24,0,0]].map(p=>new T.Vector3(...p)))
 if(racks.length)instances(root,new T.TubeGeometry(hoop,19,.025,7,false),racks,alloy,true)
 instances(root,box,wood,matte,true);instances(root,box,stone,matte,true);instances(root,box,liners,matte)
 instances(root,box,metal,alloy,true);instances(root,tube,posts,alloy,true);instances(root,leafSpray,foliage,matte,true)
 return furniture.features.length
}
export function streetscape(finishes){
 const group=new T.Group();group.name='Municipal footpaths and illustrative piazza'
 const surveyColors={carriageway:'#112934',gutter:'#477981',medianGravel:'#376554',medianPaved:'#547268',
  medianGrass:'#376554',tram:'#223644',nature:'#376554',footway:'#285164',kerb:'#7cabb7',outer:'#1b3447',park:'#376171',plaza:'#416777'}
 const mapped=[]
 const register=(node,key)=>{
  if(!node)return
  if(['carriageway','outer','tram'].includes(key))node.material.userData.cityPaintProfile='tarmac'
  if(['footway','kerb','park','plaza','medianPaved'].includes(key))node.material.userData.cityPaintProfile='paving'
  mapped.push([node,node.material,new T.MeshBasicMaterial({color:surveyColors[key]})])
 }
 const parkPaths=[],locatedPaths=[],pieces=[],band=[]
 for(const rings of paths.polygons){
  const [a,b,c,d]=ringBounds(rings[0]), mid=[(a+b)/2,(c+d)/2]
  const isPlaza=rings===plazaPath
  const inPark=mid[0]>-44&&mid[0]<44&&mid[1]>-73&&mid[1]<27
  if(inPark){locatedPaths.push(rings);if(!isPlaza)parkPaths.push(makePolygon(rings,.386))}
 }
 const pave=paving()
 const y={carriageway:.231,gutter:.236,medianGravel:.273,medianPaved:.278,medianGrass:.279,tram:.248,nature:.275,footway:.284}
 for(const key of Object.keys(y)){
  const colors={carriageway:'#646377',gutter:'#9b8a76',medianGravel:'#a69575',medianPaved:'#c6ae8e',medianGrass:'#829961',tram:'#66666a',nature:'#87976a',footway:'#dfcaaa'}
  const maps={carriageway:finishes.asphalt,gutter:finishes.paving,medianGravel:finishes.asphalt,medianPaved:finishes.paving,medianGrass:finishes.grass,tram:finishes.paving,nature:finishes.grass,footway:finishes.paving}
  register(stitch(group,roads.surfaces[key].map(rings=>makePolygon(rings,y[key])),
   standard(colors[key],maps[key]||{})),key)
 }
 const extendsBeyondTerrain=[new T.Vector3(1,0,0),new T.Vector3(-1,0,0),
  new T.Vector3(0,0,1),new T.Vector3(0,0,-1)].map(normal=>new T.Plane(normal,282.49))
 const outskirts=stitch(group,roads.outerCorridors.map(rings=>makePolygon(rings,.23)),
  standard('#6e737c',{...finishes.asphalt,clippingPlanes:extendsBeyondTerrain}))
 register(outskirts,'outer')
 if(outskirts)mapped[mapped.length-1][2].clippingPlanes=extendsBeyondTerrain
 // Actual mapped kerb polygons get depth instead of placing kerbs along every pavement seam.
 const borders=roads.surfaces.kerb.map(rings=>{
  const draw=(p,r)=>{r.forEach(([x,z],i)=>i?p.lineTo(x,-z):p.moveTo(x,-z));p.closePath();return p}
  const shape=draw(new T.Shape(),rings[0]);shape.holes=rings.slice(1).map(r=>draw(new T.Path(),r))
  const g=new T.ExtrudeGeometry(shape,{depth:.056,bevelEnabled:false,steps:1,curveSegments:1})
  g.rotateX(-Math.PI/2);g.translate(0,.245,0);return g
 })
 register(stitch(group,borders,standard('#d3b99a',finishes.paving)),'kerb')
 register(stitch(group,parkPaths,standard('#c4a880',{map:pave})),'park')
 if(plazaPath){
  const [a,b,c,d]=ringBounds(plazaPath[0]),x=(a+b)/2,z=(c+d)/2
  register(stitch(group,[makePolygon(plazaPath,.392)],standard('#c38b72',{...finishes.paving,roughness:.93})),'plaza')
  // Inlaid sundial is an interpretive recreation of the documented motif, not a survey.
  const r=Math.min(b-a,d-c)*.40
  for(const [ri,ro] of [[r*.71,r*.73],[r*.76,r*.79],[r*.95,r],[r*.25,r*.265]]){
   const g=new T.RingGeometry(ri,ro,72);g.rotateX(-Math.PI/2);g.translate(x,.401,z);band.push(g)
  }
  for(let i=0;i<24;i++){
   const angle=i*Math.PI/12,len=i%6===0?.54:.24
   pieces.push({p:[x+Math.cos(angle)*r*.87,.397,z+Math.sin(angle)*r*.87],s:[len,.015,.037],q:[0,-angle,0]})
  }

 }
 stitch(group,band,standard('#6a5350'))
 instances(group,box,pieces,standard('#e2b28a'))
 const furnitureCount=civicFurniture(group,locatedPaths)
 let surveyed=false
 const details=group.children.filter(node=>!mapped.some(([surface])=>surface===node))
 return {group,polygons:paths.polygons.length,kerbs:roads.counts.kerb,plaza:Boolean(plazaPath),furniture:furnitureCount,racks:furniture.counts.rack??0,
  setSurvey(on){
   if(surveyed===on)return
   surveyed=on
   for(const [node,original,style] of mapped)node.material=on?style:original
   for(const node of details)node.visible=!on
  }}

}
function palmFrond(){
 const pos=[],colors=[]
 const vertex=([x,y,z],shade)=>{pos.push(x,y,z);colors.push(shade,shade,shade*.9)}
 const root=[0,0,0], stalkTip=[0,.19,.49]
 const tri=(a,b,c,sa,sb,sc)=>{vertex(a,sa);vertex(b,sb);vertex(c,sc)}
 tri(root,[-.055,.14,.53],[.055,.14,.53],.45,.62,.65)
 for(let j=0;j<12;j++){
  const a=(j/11-.5)*2.44, dx=Math.sin(a),dz=Math.cos(a)
  const left=[dx*.32-Math.cos(a)*.047,.25,.49+dz*.32+Math.sin(a)*.047]
  const right=[dx*.32+Math.cos(a)*.047,.23,.49+dz*.32-Math.sin(a)*.047]
  const ridge=[dx*.65,.22-.08*Math.abs(dx),.49+dz*.65]
  const tip=[dx*.91,.04-.09*Math.abs(dx),.49+dz*.91]
  const light=.74+j%3*.105
  tri(stalkTip,left,ridge,.54,light*.82,light)
  tri(stalkTip,ridge,right,.54,light,light*.87)
  tri(left,tip,ridge,light*.82,light*.79,light)
  tri(ridge,tip,right,light,light*.79,light*.87)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.computeVertexNormals();g.computeBoundingSphere()
 return g
}

export function detailedForest(trees,animate=m=>m,{study=false}={}){
 const group=new T.Group(), thick=[],main=[],nearby=[],outer=[],sprays=[],fronds=[]
 const original=new T.Group(), painted=new T.Group();painted.visible=false;group.add(original,painted)
 group.name='Street-scale crowns at recorded tree locations'
 let owner, matched=0
 const forms=new Set()
 const up=new T.Vector3(0,1,0)
 const addBranch=(a,b,w,c)=>{
  const u=new T.Vector3(...a),v=new T.Vector3(...b),delta=v.clone().sub(u)
  thick.push({p:u.add(v).multiplyScalar(.5).toArray(),s:[w,delta.length(),w],q:new T.Quaternion().setFromUnitVectors(up,delta.normalize()),c,owner})
 }
 trees.forEach(tree=>{
  owner=tree.id
  const [x,z]=tree.p, i=treeVisualSeed(owner)
  const distance=Math.hypot(x,z+12), near=distance<120
  const r=Number.isFinite(tree.dbh)?T.MathUtils.clamp(1.1+tree.dbh*.037,1.35,4.6):2.2
  const v=treeForm(tree), h=Math.max(3.25,r*v.rise), w=r*v.width
  if(v!==treeForms.fallback){matched++;forms.add(v)}
  const rotation=seedFloat(i)*Math.PI*2, leanX=v.lean*Math.cos(rotation), leanZ=v.lean*Math.sin(rotation)
  const baseWidth=Math.max(.087,r*.09), root=[x,.31,z]
  const knee=[x+leanX*.6,h*.38+.31,z+leanZ*.6]
  const fork=[x+leanX,h*(v===treeForms.palm ? .91 : .69)+.31,z+leanZ]
  addBranch(root,knee,baseWidth,v.bark)
  addBranch(knee,fork,baseWidth*.72,v.bark)
  v.bands.forEach(([level,radius,sx,sy,sz,count],band)=>{
   const n=Math.max(1,Math.round(count*(near ? .85 : .55)))
   for(let j=0;j<n;j++){
    const seed=i+band*151+j*53
    const theta=rotation+band*1.73+j*Math.PI*2/n+(seedFloat(seed+7)-.5)*.32
    const u=Math.cos(theta),t=Math.sin(theta),stretch=.80+.34*seedFloat(seed+36)
    if(v===treeForms.palm){
     fronds.push({p:fork,s:[w*sx*1.8,w*sx*1.52,w*sx*1.85],q:new T.Quaternion().setFromEuler(new T.Euler(band ? .24 : .65,theta,(seedFloat(seed)-.5)*.34,'YXZ')),c:v.colors[(j+band)%4],owner})
     continue
    }
    const d=w*radius*stretch
    const center=[x+leanX*.55+u*d,h*(level+(seedFloat(seed+5)-.5)*.075)+.31,z+leanZ*.55+t*d]
    const part={p:center,s:[w*sx*stretch,h*sy*stretch,w*sz*stretch],q:[(seedFloat(seed+23)-.5)*.29,theta,(seedFloat(seed+71)-.5)*.33],c:v.colors[(j+band+(i%4))%4],owner,form:v.geometry}
    ;(near?nearby:main).push(part)
    if(near&&radius>.22&&j%2===0){
     const from=band===0?knee:fork
     const elbow=[from[0]*.55+center[0]*.45,from[1]*.57+center[1]*.43,from[2]*.55+center[2]*.45]
     if(v===treeForms.apple||v===treeForms.gum||v===treeForms.fig){elbow[0]+=t*r*.18;elbow[2]-=u*r*.18}
     addBranch(from,elbow,baseWidth*.48,v.bark)
     addBranch(elbow,center,baseWidth*.27,v.bark)
    }
    if(distance<71&&radius>.22&&j%2===0){
     outer.push({...part,p:[center[0]+u*w*sx*.70,center[1]-.09,center[2]+t*w*sz*.70],s:part.s.map(n=>n*.45)})
     for(let k=0;k<3;k++){
      const a=theta+k*2.399, reach=w*sx*(.56+.41*seedFloat(seed+k+113))
      sprays.push({...part,p:[center[0]+Math.cos(a)*reach,center[1]+(seedFloat(seed+k+99)-.5)*part.s[1],center[2]+Math.sin(a)*reach],s:[w*sx*.28,h*sy*.23,w*sz*.30],q:[.21*Math.sin(a),a,.30]})
     }
    }
   }
  })
 })
 const bark=displayTexture((ctx,s)=>{
  ctx.fillStyle='#d5cec3';ctx.fillRect(0,0,s,s)
  for(let i=0;i<290;i++){
   const x=seedFloat(3*i)*s,y=seedFloat(3*i+1)*s
   ctx.fillStyle=i%3?'rgba(70,53,40,.17)':'rgba(254,242,216,.29)'
   ctx.fillRect(x,y,1+seedFloat(i+19)*2,5+seedFloat(i+23)*33)
  }
 })
 const filters=[]
 const render=(geom,parts,mat,shadow,root=group)=>{
  const batch=instances(root,geom,parts,mat,shadow)
  if(batch)filters.push(instanceVisibility(batch,parts.map(node=>node.owner)))
 }
 render(unitBranch,thick,standard('#ffffff',{map:bark,bumpMap:bark,bumpScale:.12}),true)
 const foliage=animate(standard('#ffffff',{map:leafDetail()}))
 render(palmFrond(),fronds,animate(standard('#ffffff',{vertexColors:true,side:T.DoubleSide})),true)
 render(unitCrown,nearby,foliage,true,original)
 render(twigCrown,main,foliage,true)
 render(twigCrown,outer,foliage,false,original)
 render(leafSpray,sprays,foliage,false,original)
 // Smaller and staggered brush masses replace the round display clusters near
 // the pilot. Rest-space vertices and per-owner masking work with tree wind.
 const dryPaint=finishBrushCrown(animate(standard('#ffffff',{vertexColors:true,side:T.DoubleSide,emissive:'#51602C',emissiveIntensity:.15})))
 dryPaint.userData.authoredPaint=true
 const pale=new T.Color('#f5e4ac')
 const brushForms=[createBrushCrown(74,47),createBrushCrown(149,43),createBrushCrown(427,41)]
 for(let i=0;i<brushForms.length;i++){
  const deposits=[...nearby,...outer].filter(part=>part.form===i).map((part,n)=>{
   const [a,b,c]=part.s
   return {...part,s:[a*(1.05+.15*seedFloat(n+17)),b*(1.04+.27*seedFloat(n+71)),c*(1.05+.16*seedFloat(n+33))],
    q:[(seedFloat(n*8+i)-.5)*.65,part.q[1],.28*(seedFloat(n*9+i)-.5)],
    c:new T.Color(part.c).lerp(pale,.24+.28*seedFloat(n*5+i))}
  })
  render(brushForms[i],deposits,dryPaint,true,painted)
 }
 group.paintedCrownBatches=painted.children.length
 group.treeFormGroups=forms.size
 group.treeFormMatched=matched
 const record=study?trees.find(isPlaneSpecimen):null
 const specimen=record?createPlaneSpecimen(T,record):null
 if(specimen)group.add(specimen)
 let usePaint=false,hiddenTrees=new Set(), specimenFoliage=true
 const sync=()=>{
  painted.visible=usePaint;original.visible=!usePaint
  const suppress=usePaint&&record&&!hiddenTrees.has(record.id)?new Set([...hiddenTrees,record.id]):hiddenTrees
  filters.forEach(f=>f(suppress))
  if(specimen){
   specimen.visible=usePaint&&!hiddenTrees.has(record.id)
   specimen.showFoliage(specimenFoliage)
  }
 }
 group.setPainted=on=>{usePaint=on;sync()}
 group.setHiddenInventory=hidden=>{hiddenTrees=hidden;sync()}
 group.setSpecimenFoliage=on=>{specimenFoliage=on;sync()}
 group.specimen=specimen
 sync()
 return group
}
