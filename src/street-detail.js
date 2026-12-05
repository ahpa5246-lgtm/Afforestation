import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import paths from '../eco/footpaths.json'

// This layer is deliberately display-only. The path outlines are municipal;
// furniture, kerb profiles, surface treatments and crown form are illustrative.
const seedFloat=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)}
const standard=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.91,...extra})
const box=new T.BoxGeometry(1,1,1)
const unitBranch=new T.CylinderGeometry(.48,1,1,7)
const unitCrown=new T.IcosahedronGeometry(1,3)
const leafVolume=unitCrown.getAttribute('position')
for(let i=0;i<leafVolume.count;i++){
 const x=leafVolume.getX(i),y=leafVolume.getY(i),z=leafVolume.getZ(i)
 const wobble=1+.068*Math.sin(x*19+z*12)*Math.cos(y*14-z*9)+.035*Math.sin(x*39+y*19+z*34)
 leafVolume.setXYZ(i,x*wobble,y*wobble,z*wobble)
}
unitCrown.computeVertexNormals()
const twigCrown=new T.IcosahedronGeometry(1,1)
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
}
export function streetscape(){
 const group=new T.Group();group.name='Municipal footpaths and illustrative piazza'
 const sidewalk=[],parkPaths=[],kerbs=[],small=[],pieces=[],band=[]
 for(const rings of paths.polygons){
  const [a,b,c,d]=ringBounds(rings[0]), mid=[(a+b)/2,(c+d)/2]
  const isPlaza=rings===plazaPath
  const inPark=mid[0]>-44&&mid[0]<44&&mid[1]>-73&&mid[1]<27
  if(isPlaza)continue
  const y=inPark?.386:.291
  ;(inPark?parkPaths:sidewalk).push(makePolygon(rings,y))
  if(inPark)continue
  const ring=rings[0]
  for(let i=1;i<ring.length;i++){
   const [x,z]=ring[i-1], [u,v]=ring[i], len=Math.hypot(u-x,v-z)
   if(len<1.4||Math.hypot((x+u)/2,(z+v)/2)>155)continue
   kerbs.push({p:[(x+u)/2,.265,(z+v)/2],s:[len+.018,.078,.12],q:[0,-Math.atan2(v-z,u-x),0]})
  }
 }
 const pave=paving()
 stitch(group,sidewalk,standard('#b5ada1',{map:pave}))
 stitch(group,parkPaths,standard('#beab91',{map:pave}))
 instances(group,box,kerbs,standard('#958477'))
 if(plazaPath){
  const [a,b,c,d]=ringBounds(plazaPath[0]),x=(a+b)/2,z=(c+d)/2
  stitch(group,[makePolygon(plazaPath,.392)],standard('#a65e49',{map:pave}))
  // Inlaid sundial is an interpretive recreation of the documented motif, not a survey.
  const r=Math.min(b-a,d-c)*.40
  for(const [ri,ro] of [[r*.76,r*.79],[r*.96,r]]){
   const g=new T.RingGeometry(ri,ro,72);g.rotateX(-Math.PI/2);g.translate(x,.401,z);band.push(g)
  }
  for(let i=0;i<24;i++){
   const angle=i*Math.PI/12,len=i%6===0?.54:.24
   pieces.push({p:[x+Math.cos(angle)*r*.87,.397,z+Math.sin(angle)*r*.87],s:[len,.015,.037],q:[0,-angle,0]})
  }
  for(const [u,v,rot] of [[-8,-3,0],[-7,5,.23],[6,-5,.32],[7,4,-.25]]){
   if(!pointIn([x+u,z+v],plazaPath[0]))continue
   for(let i=0;i<3;i++)small.push({p:[x+u,.84,z+v+i*.115],s:[1.6,.09,.105],q:[0,rot,0],c:'#77574a'})
   for(const offset of [-.55,.55])small.push({p:[x+u+offset,.63,z+v+.11],s:[.075,.48,.31],q:[0,rot,0],c:'#45494a'})
  }
 }
 stitch(group,band,standard('#dab286'))
 instances(group,box,pieces,standard('#e2b28a'))
 instances(group,box,small,standard('#ffffff'),true)
 return {group,polygons:paths.polygons.length,kerbs:kerbs.length,plaza:Boolean(plazaPath)}
}
function style(name){
 const s=(name||'').toLowerCase()
 if(/gum|eucalyptus|corymbia|angophora/.test(s))return {rise:2.25,width:.84,colors:['#526a49','#667a50','#7c8650','#6a845e'],bark:'#9f8d71'}
 if(/plane|platanus|elm|ulmus/.test(s))return {rise:2.0,width:1.04,colors:['#526a3b','#688745','#80965a','#526e48'],bark:'#827762'}
 if(/pine|cedar|cypress|pinus|cedrus/.test(s))return {rise:2.6,width:.77,colors:['#354f45','#40634c','#4f7051','#648269'],bark:'#79664d'}
 return {rise:1.94,width:.95,colors:['#536e45','#658747','#79944e','#577752'],bark:'#75654b'}
}
export function detailedForest(trees){
 const group=new T.Group(), thick=[],main=[],nearby=[],outer=[]
 group.name='Street-scale crowns at recorded tree locations'
 const up=new T.Vector3(0,1,0)
 const addBranch=(a,b,w,c)=>{
  const u=new T.Vector3(...a),v=new T.Vector3(...b),delta=v.clone().sub(u)
  thick.push({p:u.add(v).multiplyScalar(.5).toArray(),s:[w,delta.length(),w],q:new T.Quaternion().setFromUnitVectors(up,delta.normalize()),c})
 }
 trees.forEach((tree,i)=>{
  const [x,z]=tree.p
  const near=Math.hypot(x,z+12)<120
  const r=Number.isFinite(tree.dbh)?T.MathUtils.clamp(1.1+tree.dbh*.037,1.35,4.6):2.2
  const v=style(tree.species||tree.name),h=Math.max(3.25,r*v.rise),w=r*v.width
  const mark=seedFloat(i*19)*Math.PI*2
  const spread=near?6:3
  addBranch([x,.31,z],[x+.12,h*.69,z-.10],Math.max(.075,r*.079),v.bark)
  for(let j=0;j<spread;j++){
   const angle=mark+j*Math.PI*2/spread, rad=w*(.30+.25*seedFloat(i*23+j))
   const center=[x+Math.cos(angle)*rad,h*(.76+.13*seedFloat(i*19+j))+0.3,z+Math.sin(angle)*rad]
   const scale=w*(.39+.17*seedFloat(i*43+j))
   if(near){
    addBranch([x+.05,h*.40,z],center,Math.max(.035,r*.041),v.bark)
    outer.push({p:[center[0]+Math.cos(angle)*w*.32,center[1]-.13,center[2]+Math.sin(angle)*w*.32],s:[scale*.48,scale*.56,scale*.47],q:[angle,angle,0],c:v.colors[(i+j+2)%4]})
   }
   ;(near?nearby:main).push({p:center,s:[scale,h*.16,scale*.91],q:[.3*Math.sin(angle),angle,.18],c:v.colors[(i+j)%4]})
  }
  ;(near?nearby:main).push({p:[x-.12,h*.94+.3,z+.16],s:[w*.57,h*.17,w*.52],q:[0,mark,0],c:v.colors[(i+1)%4]})
 })
 instances(group,unitBranch,thick,standard('#ffffff'),true)
 const foliage=standard('#ffffff',{map:leafDetail()})
 instances(group,unitCrown,nearby,foliage,true)
 instances(group,twigCrown,main,foliage,true)
 instances(group,twigCrown,outer,foliage,false)
 return group
}
