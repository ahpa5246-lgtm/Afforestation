import * as T from 'three'
import details from '../data/carlton-ground-details.json'
import {roadLookup} from './street-geometry.js'
import {grateHeight,mapLabelAt,nearestEdgeAngle} from './ground-detail-spec.js'

const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.82,...extra})
const total=line=>line.slice(1).reduce((n,[x,z],i)=>n+Math.hypot(x-line[i][0],z-line[i][1]),0)
const DARK='#302a2b', PALE='#71625a'
export function groundDetails(roads){
 const group=new T.Group(), labels=new T.Group(), at=roadLookup(roads.surfaces)
 const tops=[],bars=[]
 const kerbs=roads.surfaces.kerb.flatMap(([ring])=>ring.slice(1).map((end,i)=>[ring[i],end]))
 for(const [,x,z,length,width] of details.grates){
  const h=grateHeight(at,x,z), yaw=nearestEdgeAngle(x,z,kerbs)
  tops.push([x,h,z,length,.014,width,yaw])
  const n=Math.min(16,Math.max(3,Math.round(length/.066)))
  for(let i=0;i<n;i++){
   const a=length*((i+.5)/n-.5)
   bars.push([x+Math.cos(yaw)*a,h+.011,z-Math.sin(yaw)*a,length/n*.43,.008,width*.91,yaw])
  }
 }
 function batch(parts,color){
  const poses=new T.Object3D(),obj=new T.InstancedMesh(new T.BoxGeometry(1,1,1),mat(color),parts.length)
  parts.forEach(([x,y,z,a,b,c,yaw],i)=>{
   poses.position.set(x,y,z);poses.scale.set(a,b,c);poses.rotation.y=yaw;poses.updateMatrix();obj.setMatrixAt(i,poses.matrix)
  });obj.receiveShadow=true;group.add(obj)
 }
 batch(tops,DARK);batch(bars,PALE)
 for(const [name,segments] of details.streets){
  const line=segments.reduce((a,b)=>total(a)>total(b)?a:b,[])
  const length=total(line);if(length<24)continue
  const pos=mapLabelAt(line,length*.54);if(!pos)continue
  const [x,z]=pos
  let yaw=pos[2];while(yaw>Math.PI/2)yaw-=Math.PI;while(yaw<-Math.PI/2)yaw+=Math.PI
  const c=document.createElement('canvas');c.width=512;c.height=90
  const ctx=c.getContext('2d');ctx.font='600 43px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillStyle='#fff8eb';ctx.roundRect(5,8,502,74,16);ctx.fill()
  ctx.fillStyle='#392e31';ctx.fillText(name,256,46,475)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  const geometry=new T.PlaneGeometry(Math.min(24,length*.70),4.1);geometry.rotateX(-Math.PI/2)
  const m=new T.Mesh(geometry,new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,alphaTest:.07,toneMapped:false}))
  m.position.set(x,.64,z);m.rotation.y=-yaw;labels.add(m)
 }
 group.add(labels)
 return {group,labels,grates:tops.length,streetLabels:labels.children.length,source:details}
}
