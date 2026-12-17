import {BufferGeometry,Float32BufferAttribute,IcosahedronGeometry,Vector3,Color} from 'three'
import {sampleBrushSurface} from './vendor/brush-surface.js'

const ink=['#304b40','#42643f','#607939','#839a3e','#adb44b','#c5bf46','#e0c85e'].map(x=>new Color(x))
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x))
const grain=(x,y,z,seed)=>Math.sin(4.5*x+3.7*z+seed*.11)*Math.cos(4.0*y-3.8*z+seed*.07)
const sweep=new Vector3(.88,.37,.29).normalize()
const lit=new Vector3(-.68,.69,.23).normalize()
const rim=[[-.92,-.15],[-.68,-.50],[.43,-.48],[.96,-.22],[.78,.10],[.89,.36],[.28,.56],[-.76,.44]]

export function createBrushCrown(seed=74,budget=54){
 const shell=new IcosahedronGeometry(1,3)
 const shellP=shell.getAttribute('position')
 for(let i=0;i<shellP.count;i++){
  const x=shellP.getX(i),y=shellP.getY(i),z=shellP.getZ(i)
  const k=.89+grain(x,y,z,seed)*.14+.055*Math.cos(x*9+z*5-y*7)
  shellP.setXYZ(i,x*k,y*k*(y<0?.81:1),z*k)
 }
 shell.computeVertexNormals()
 const points=sampleBrushSurface(shell,seed,.51,budget)
 const positions=[],normals=[],pigment=[],strokes=[]
 const direct=(n,other=0)=>clamp(n.dot(lit)*.65+.39+other,0,1)
 const shade=new Color(),face=new Vector3(),edge=new Vector3()
 const A=new Vector3(),B=new Vector3(),C=new Vector3()
 const tint=(tone)=>ink[clamp(Math.floor(tone*ink.length),0,ink.length-1)]
 function emit(a,b,c,base,pale,faceNormal=null,brush=null){
  if(!faceNormal)face.subVectors(b,a).cross(edge.subVectors(c,a)).normalize()
  const n=faceNormal||face
  for(const [index,[point,weight]] of [[a,0],[b,pale],[c,.38*pale]].entries()){
   positions.push(point.x,point.y,point.z)
   normals.push(n.x,n.y,n.z)
   strokes.push(...(brush?.[index]??[0,0,0]))
   shade.copy(base).multiplyScalar(1+weight);pigment.push(shade.r,shade.g,shade.b)
  }
 }
 for(let i=0;i<shellP.count;i+=3){
  A.fromBufferAttribute(shellP,i);B.fromBufferAttribute(shellP,i+1);C.fromBufferAttribute(shellP,i+2)
  face.subVectors(B,A).cross(edge.subVectors(C,A)).normalize()
  emit(A,B,C,tint(direct(face,-.19)),.03,face)
 }
 const center=new Vector3(),N=new Vector3(),T=new Vector3(),V=new Vector3()
 for(let j=0;j<points.count;j++){
  center.fromArray(points.centers,j*3);N.fromArray(points.normals,j*3)
  const r=points.seeds[j],p=points.sizes[j]
  T.copy(sweep).addScaledVector(N,-sweep.dot(N))
  if(T.lengthSq()<.06)T.set(0,0,1).addScaledVector(N,-N.z)
  T.normalize().applyAxisAngle(N,(r-.5)*.75)
  V.copy(N).cross(T)
  const l=p*(.45+.18*r),w=p*(.22+.16*r)
  const polygon=rim.map(([x,y],i)=>center.clone()
   .addScaledVector(T,x*l*(.88+.23*Math.sin(seed+r*30+i*5)))
   .addScaledVector(V,y*w*(.84+.24*Math.cos(j+i*13)))
   .addScaledVector(N,.035+(i%3)*.018+(x+y)*.018))
  const ridge=center.clone().addScaledVector(T,-l*.26).addScaledVector(V,w*.09).addScaledVector(N,.101+.075*r)
  const tone=direct(N,(r-.5)*.45)
  for(let i=0;i<polygon.length;i++){
   const base=tint(tone+((i===1||i===2||i===3)?.17:-.046))
   emit(ridge,polygon[i],polygon[(i+1)%polygon.length],base,.12,N,
    [[-.26,.09,1+r],[...rim[i],1+r],[...rim[(i+1)%rim.length],1+r]])
  }
  // A short impasto seam on the lit edge. It is a solid strip, not a billboard.
  if(tone>.63){
   const a=ridge.clone().addScaledVector(N,.009)
   const b=polygon[1].clone().lerp(ridge,.20).addScaledVector(N,.009)
   const c=polygon[2].clone().lerp(ridge,.37).addScaledVector(N,.009)
   emit(a,b,c,tint(tone+.14),.16,N)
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
    float lines=wave*68.0+seed*11.0;
    float detail=1.0-smoothstep(.5,2.1,fwidth(lines));
    float bristle=sin(lines)*.075+sin(lines*.521+seed*43.0)*.09;
    float dry=.91+.11*sin(u*6.3+seed*151.0)+detail*bristle;
    diffuseColor.rgb*=mix(vec3(1.0),vec3(dry*1.05,dry,dry*.95),step(.8,seed));`)
 }
 return material
}
