import {softenContour} from './painterly-contour.js'
import {BufferGeometry,Float32BufferAttribute,IcosahedronGeometry,Vector3,Color} from 'three'
import {sampleBrushSurface} from './vendor/brush-surface.js'

const ink=['#254c53','#386958','#57864e','#87a647','#afb43d','#d4b745','#f3cf63'].map(x=>new Color(x))
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x))
const grain=(x,y,z,seed)=>Math.sin(4.5*x+3.7*z+seed*.11)*Math.cos(4.0*y-3.8*z+seed*.07)
const sweep=new Vector3(.88,.37,.29).normalize()
const lit=new Vector3(-.68,.69,.23).normalize()
const rim=softenContour([[-.92,-.15],[-.68,-.50],[.43,-.48],[.96,-.22],[.78,.10],[.89,.36],[.28,.56],[-.76,.44]],.24)

export function createBrushCrown(seed=74,budget=54){
 const shell=new IcosahedronGeometry(1,2)
 const shellP=shell.getAttribute('position')
 for(let i=0;i<shellP.count;i++){
  const x=shellP.getX(i),y=shellP.getY(i),z=shellP.getZ(i)
  const k=.86+grain(x,y,z,seed)*.17+.085*Math.cos(x*9+z*5-y*7)
  shellP.setXYZ(i,x*k,y*k*(y<0?.81:1),z*k)
 }
 // Underpainting normals are continuous across duplicated triangle vertices.
 // The varying leaf surfaces carry the sharper, directional brushwork.
 const ns=shell.getAttribute('normal'),radial=new Vector3()
 for(let i=0;i<shellP.count;i++){
  radial.fromBufferAttribute(shellP,i)
  radial.y*=radial.y<0?1.24:1
  radial.normalize();ns.setXYZ(i,radial.x,radial.y,radial.z)
 }
 const points=sampleBrushSurface(shell,seed,.51,budget)
 const positions=[],normals=[],pigment=[],strokes=[]
 const direct=(n,other=0)=>clamp(n.dot(lit)*.65+.39+other,0,1)
 const shade=new Color(),n=new Vector3()
 const A=new Vector3()
 const tint=(tone)=>{
  const t=clamp(tone,0,1)*(ink.length-1),i=Math.floor(t)
  return shade.copy(ink[i]).lerp(ink[Math.min(ink.length-1,i+1)],t-i)
 }
 function vertex(point,normal,tone,brush){
  positions.push(point.x,point.y,point.z)
  normals.push(normal.x,normal.y,normal.z)
  strokes.push(...brush)
  const c=tint(tone);pigment.push(c.r,c.g,c.b)
 }
 for(let i=0;i<shellP.count;i++){
  A.fromBufferAttribute(shellP,i);n.fromBufferAttribute(ns,i)
  const wash=grain(A.x,A.y,A.z,seed)*.10
  vertex(A,n,direct(n,wash-.11),[0,0,0])
 }
 const center=new Vector3(),N=new Vector3(),T=new Vector3(),V=new Vector3()
 for(let j=0;j<points.count;j++){
  center.fromArray(points.centers,j*3);N.fromArray(points.normals,j*3)
  const r=points.seeds[j],p=points.sizes[j]
  T.copy(sweep).addScaledVector(N,-sweep.dot(N))
  if(T.lengthSq()<.06)T.set(0,0,1).addScaledVector(N,-N.z)
  T.normalize().applyAxisAngle(N,(r-.5)*.75)
  V.copy(N).cross(T)
  const l=p*(.62+.36*r),w=p*(.25+.20*r)
  const polygon=rim.map(([x,y],i)=>center.clone()
   .addScaledVector(T,x*l*(.95+.09*Math.sin(seed+r*30+x*5+y)))
   .addScaledVector(V,y*w*(.94+.10*Math.cos(j+x*3-y*4)))
   .addScaledVector(N,.034+(x+y)*.018))
  const ridge=center.clone().addScaledVector(T,-l*.18).addScaledVector(V,w*.06).addScaledVector(N,.072+.050*r)
  const tone=direct(N,(r-.5)*.89+grain(center.x,center.y,center.z,seed)*.12)
  const dab=(i)=>{
   const [u,v]=rim[i]
   n.copy(N).addScaledVector(T,u*.16).addScaledVector(V,v*.21).normalize()
   vertex(polygon[i],n,tone+u*.068-v*.15-.032,[u,v,1+r])
  }
  for(let i=0;i<polygon.length;i++){
   vertex(ridge,N,tone+.093,[-.18,.06,1+r])
   dab(i);dab((i+1)%polygon.length)
  }
 }
 shell.dispose()
 const geo=new BufferGeometry()
 geo.setAttribute('position',new Float32BufferAttribute(positions,3))
 geo.setAttribute('normal',new Float32BufferAttribute(normals,3))
 geo.setAttribute('color',new Float32BufferAttribute(pigment,3))
 geo.setAttribute('brushLocal',new Float32BufferAttribute(strokes,3))
 geo.computeBoundingSphere()
 geo.userData.deposits=points.count
 return geo
}


// Bristle lines share each deposit's local axes. Suppress subpixel stripes in
// the distance so the trees hold together instead of shimmering on movement.
export function finishBrushCrown(material){
 const prior=material.onBeforeCompile
 const key=material.customProgramCacheKey()
 material.customProgramCacheKey=()=>key+'|raised-oil-bristles'
 material.onBeforeCompile=function(s,r){
  prior.call(this,s,r)
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 brushLocal; varying vec3 vqBrushLocal;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvqBrushLocal=brushLocal;')
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vqBrushLocal;')
   .replace('#include <color_fragment>',`#include <color_fragment>
    vec3 dab=vqBrushLocal;
    float u=dab.x,v=dab.y,seed=dab.z;
    float wave=v+(u*u*.038)+.019*sin(9.0*u+seed*13.0);
    float lines=wave*56.0+seed*11.0;
    float detail=1.0-smoothstep(.81,2.95,fwidth(lines));
    float bristle=sin(lines)*.125+sin(lines*.521+seed*43.0)*.105;
    float drag=.06*sin(u*13.0+seed*73.0+v*1.6);
    float dry=.93+.12*sin(u*6.3+seed*151.0)+detail*(bristle+drag);
    float gold=smoothstep(.40,.96,fract(seed*15.71+v*.28));
    vec3 stroke=diffuseColor.rgb*vec3(dry*1.06,dry,dry*.89);
    stroke+=vec3(.123,.082,.012)*gold*(.65+.35*detail);
    stroke+=vec3(.009,.054,.060)*smoothstep(.62,.96,fract(seed*9.36-u*.26));
    diffuseColor.rgb=mix(diffuseColor.rgb,stroke,step(.8,seed));`)
 }
 return material
}
