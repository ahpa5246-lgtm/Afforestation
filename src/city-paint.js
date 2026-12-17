import {createPaintTexture} from './vendor/paint-texture.js'

const perspectives=new Set(['orbit','park','street','lygon','skyline'])
export const paintVisible=({enabled,architecture,holographic,analytical,camera})=>
 Boolean(enabled&&architecture&&!holographic&&!analytical&&perspectives.has(camera))

// Sample the paint field in rest-space metres, before wind deformation. The
// texture is display-only: no new geometry, hit targets or observations.
export function cityPaint(){
 const mix={value:0}, applied=new WeakSet()
 let paintTexture
 function material(mat,kind){
  if(!mat?.isMeshStandardMaterial||mat.userData.authoredPaint||mat.transparent||applied.has(mat))return
  applied.add(mat)
  const previous=mat.onBeforeCompile
  const key=mat.customProgramCacheKey()
  const {scale,contrast,warmth}=({
   city:{scale:.34,contrast:.72,warmth:.47},
   foliage:{scale:.44,contrast:1.04,warmth:.59},
   street:{scale:.29,contrast:.49,warmth:.30}
  })[kind]
  mat.customProgramCacheKey=()=>key+'|carlton-paint-v2|'+kind
  mat.onBeforeCompile=function(shader,renderer){
   previous.call(this,shader,renderer)
   paintTexture??=createPaintTexture({size:256,seed:'carlton-ochre',broadStrokeCount:44,detailStrokeCount:100,bristleDensity:1.14}).texture
   shader.uniforms.vqPaintMask={value:paintTexture}
   shader.uniforms.vqPaintMix=mix
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vqPaintPosition;')
    .replace('#include <begin_vertex>',`#include <begin_vertex>
     vec4 vqRest=vec4(position,1.0);
     #ifdef USE_INSTANCING
      vqRest=instanceMatrix*vqRest;
     #endif
     vqPaintPosition=(modelMatrix*vqRest).xyz;`)
   shader.fragmentShader=shader.fragmentShader
    .replace('#include <common>',`#include <common>
     uniform sampler2D vqPaintMask;
     uniform float vqPaintMix;
     varying vec3 vqPaintPosition;`)
    .replace('#include <color_fragment>',`#include <color_fragment>
     if(vqPaintMix>0.0){
      vec3 q=vqPaintPosition*${scale.toFixed(2)};
      vec3 axis=abs(cross(dFdx(q),dFdy(q)));
      vec3 w=pow(axis/(max(max(axis.x,axis.y),axis.z)+1e-8),vec3(4.0));
      w/=max(w.x+w.y+w.z,1e-4);
      vec2 xy=vec2(q.x+q.y*.13,q.y-q.x*.21);
      vec2 zy=vec2(q.z-q.y*.17,q.y+q.z*.22);
      vec2 xz=vec2(q.x+q.z*.28,q.z-q.x*.14);
      vec4 b=texture2D(vqPaintMask,xy)*w.z
       +texture2D(vqPaintMask,zy+vec2(.29,.43))*w.x
       +texture2D(vqPaintMask,xz+vec2(.61,.19))*w.y;
      float tilt=(b.r-.5)-.54*(b.g-.5);
      float stroke=(b.b-.24)*.77+(b.a-.30)*.17+tilt*.61;
      float tint=${warmth.toFixed(2)}*stroke;
      diffuseColor.rgb*=max(vec3(.48),vec3(1.0)+vqPaintMix*(
       vec3(stroke*${contrast.toFixed(2)})+vec3(tint,tint*.20,-tint*.68)));
     }`)
  }
  mat.needsUpdate=true
 }
 return {mix,apply(root,kind){
  root?.traverse(node=>{
   if(!node.isMesh)return
   for(const mat of Array.isArray(node.material)?node.material:[node.material])material(mat,kind)
  })
 }}
}
