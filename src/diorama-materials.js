import * as T from 'three'
import {swatches,paintSwatch,contactDistance} from './diorama-paint.js'

export function dioramaKit(){
 const make=(name,srgb)=>{
  const t=new T.DataTexture(paintSwatch(name,!srgb),128,128)
  t.name='Carlton diorama '+name+(srgb?' color':' relief')
  t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(1/swatches[name].metres)
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
  t.anisotropy=4;t.needsUpdate=true
  return t
 }
 return Object.fromEntries(Object.entries(swatches).map(([name,{roughness,bump}])=>[name,{
  map:make(name,true),roughness,...(bump?{bumpMap:make(name,false),bumpScale:bump}:{})
 }]))
}

// Render-only distance above each massing element's own base, interpolated per pixel.
// Current physical lighting/shadows remain active. No light is baked into the simulation.
export function markWallBase(geometry,base){
 const pos=geometry.attributes.position, values=new Float32Array(pos.count)
 for(let i=0;i<pos.count;i++)values[i]=pos.getY(i)-base
 geometry.setAttribute('diWallHeight',new T.BufferAttribute(values,1))
}
export function groundedMasonry(material){
 material.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float diWallHeight;\nvarying float vDiWallHeight;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvDiWallHeight=diWallHeight;')
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vDiWallHeight;')
   .replace('#include <opaque_fragment>',`
    float contact = 1.0-smoothstep(0.0,${contactDistance},vDiWallHeight);
    outgoingLight *= mix(vec3(1.0),vec3(.71,.69,.76),contact);
    #include <opaque_fragment>`)
 }
 material.customProgramCacheKey=()=> 'carlton-grounded-masonry-v1'
 return material
}
