import * as T from 'three'
import traffic from '../data/carlton-traffic-sites.json'
import {interiorMark,roadLookup} from './street-geometry.js'

// Render only. White paint is interpretive and traffic coordinates identify sites, not individual poles.
export function streetMarkings(roads){
 const group=new T.Group(), paint=[], steel=[], housing=[], hoods=[]
 const at=roadLookup(roads.surfaces)
 const paved=(x,z)=>at('carriageway',x,z)&&!at('footway',x,z)
  &&!at('medianPaved',x,z)&&!at('medianGravel',x,z)&&!at('medianGrass',x,z)&&!at('tram',x,z)
 const stage=(pool,x,y,z,sx,sy,sz,yaw=0)=>pool.push([x,y,z,sx,sy,sz,yaw])
 function stripe(x,z,w,l,angle=0){
  if(interiorMark(paved,x,z,w,l,angle))stage(paint,x,.237,z,w,.008,l,angle)
 }
 // Short dashes in the two separated Lygon travel directions. Leave junctions unmarked.
 const lygon=z=>66.5-z*.136
 for(const offset of [-5.33,5.1,-8,8])for(let z=-172;z<172;z+=6.1){
  if([-127,-35,-7,47,127].some(q=>Math.abs(z-q)<9))continue
  stripe(lygon(z)+offset,z,.135,2.8,-.135)
 }
 const batch=(geometry,pool,color,shadows=false)=>{
  if(!pool.length){geometry.dispose();return}
  const material=new T.MeshStandardMaterial({color,roughness:.83})
  const mesh=new T.InstancedMesh(geometry,material,pool.length), d=new T.Object3D()
  pool.forEach(([x,y,z,a,b,c,yaw],i)=>{
   d.position.set(x,y,z);d.scale.set(a,b,c);d.rotation.y=yaw;d.updateMatrix();mesh.setMatrixAt(i,d.matrix)
  });mesh.castShadow=shadows;mesh.receiveShadow=true;group.add(mesh)
 }
 const lenses=[[],[],[]]
 let sites=0
 for(const [, ,kind,x,z] of traffic.sites){
  const anchors=[]
  // Choose nearby sidewalk locations; avoid putting aesthetic assets in active lanes.
  for(const [dx,dz] of kind==='POS'?[[-1,0],[1,0]]:[[-1,-1],[1,1],[1,-1],[-1,1]]){
   let found=null
   for(let r=4;r<=19&&!found;r+=.5){
    const px=x+dx*r,pz=z+dz*r
    if(at('footway',px,pz)&&!at('kerb',px,pz)&&!at('carriageway',px,pz))found=[px,pz]
   }
   if(found)anchors.push(found)
  }
  if(!anchors.length)continue
  sites++
  for(const [px,pz] of anchors){
   const yaw=Math.atan2(x-px,z-pz)
   stage(steel,px,1.94,pz,.09,3.3,.09,yaw)
   stage(housing,px,3.39,pz,.32,.84,.18,yaw)
   for(let i=0;i<3;i++){
    const ox=Math.sin(yaw),oz=Math.cos(yaw),y=3.39+.24-i*.24
    stage(lenses[i],px+ox*.097,y,pz+oz*.097,.159,.159,1,yaw)
    stage(hoods,px+ox*.13,y+.098,pz+oz*.13,.18,.026,.13,yaw)
   }
  }
  if(kind==='POS'){
   // Tactile look at pedestrian scale; the exact paint layout is not sourced.
   for(let px=x-14;px<x+14;px+=.64)stripe(px,z,.29,1.52,-.135)
  }
 }
 const box=()=>new T.BoxGeometry(1,1,1)
 batch(box(),paint,'#fff9ed');batch(new T.CylinderGeometry(.48,.58,1,10),steel,'#78757b',true)
 batch(box(),housing,'#2f2b2e',true);batch(box(),hoods,'#2e2a2d')
 for(let i=0;i<3;i++)batch(new T.CircleGeometry(.5,16),lenses[i],['#8e312b','#8e602c','#315844'][i])
 return {group,count:paint.length,sites}
}
