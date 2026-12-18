import {makePigmentAtlas,surfacePaint} from './pigment-atlas.js'

const perspectives=new Set(['orbit','park','street','lygon','skyline'])
export const paintVisible=({enabled,architecture,holographic,analytical,camera})=>
 Boolean(enabled&&architecture&&!holographic&&!analytical&&perspectives.has(camera))

// Rest-space triplanar sampling. Paint follows the surfaces as the camera
// moves; no filtering, paint or annotations are applied to the analysis view.
export function cityPaint(){
 const mix={value:0}, applied=new WeakSet()
 let paintTexture
 function material(mat,kind){
  if(!mat?.isMeshStandardMaterial||mat.userData.authoredPaint||mat.transparent||applied.has(mat))return
  applied.add(mat)
  const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  const {scale,angle,body,temperature,light,dark}=surfacePaint[kind]
  mat.customProgramCacheKey=()=>key+'|carlton-pigment-v3|'+kind
  mat.onBeforeCompile=function(shader,renderer){
   previous.call(this,shader,renderer)
   paintTexture??=makePigmentAtlas()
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
     varying vec3 vqPaintPosition;
     vec3 vqPigment(vec2 p, float angle, vec2 drift){
       float c=cos(angle),s=sin(angle);
       vec2 uv=mat2(c,-s,s,c)*p;
       vec3 stroke=texture2D(vqPaintMask,uv+drift).rgb;
       vec3 dry=texture2D(vqPaintMask,vec2(uv.x*1.92,uv.y*3.11)+drift*.52).rgb;
       return stroke*.78+dry*.22;
     }`)
    .replace('#include <color_fragment>',`#include <color_fragment>
     if(vqPaintMix>0.0){
      vec3 q=vqPaintPosition*${scale.toFixed(2)};
      vec3 axis=abs(cross(dFdx(q),dFdy(q)));
      vec3 w=pow(axis/(max(max(axis.x,axis.y),axis.z)+1e-8),vec3(5.0));
      w/=max(w.x+w.y+w.z,1e-4);
      float a=${angle.toFixed(2)};
      vec3 b=vqPigment(q.xy,a,vec2(.12,.28))*w.z
       +vqPigment(q.zy,-a*.71,vec2(.42,.17))*w.x
       +vqPigment(q.xz,a*.53,vec2(.62,.52))*w.y;
      float value=(b.r-.49)*1.47+(b.b-.50)*.27;
      float bias=(b.g-.50)*${temperature.toFixed(2)};
      vec3 raw=diffuseColor.rgb;
      float reflectance=.20+.80*dot(raw,vec3(.2126,.7152,.0722));
      vec3 warmed=raw*vec3(1.08,1.00,.91)+vec3(${light})*.46*reflectance;
      vec3 cooled=raw*vec3(.62,.68,.80)+vec3(${dark})*.24*reflectance;
      vec3 paint=mix(raw,warmed,clamp(value*.89+max(bias,0.0)*.53,0.0,.64));
      paint=mix(paint,cooled,clamp(-value*.87+max(-bias,0.0)*.43,0.0,.63));
      paint*=1.0+value*${body.toFixed(2)}*.39;
      diffuseColor.rgb=mix(raw,max(vec3(0.0),paint),vqPaintMix);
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
