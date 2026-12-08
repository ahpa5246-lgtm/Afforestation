import * as T from 'three'
import {surfaceKit} from './city-finishes-spec.js'

// Local copies of CC0 Poly Haven scans. Keep normal maps linear and colors sRGB.
export function finishKit(update){
 const loader=new T.TextureLoader(), kit={}
 for(const [name,spec] of Object.entries(surfaceKit)){
  const get=(piece,color)=>{
   const t=loader.load(import.meta.env.BASE_URL+'assets/streetscape/'+name+'-'+piece+'.webp',update)
   t.name=name+' '+piece;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(1/spec.metres)
   t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;t.anisotropy=4
   return t
  }
  kit[name]={map:get('color',true),normalMap:get('normal',false),normalScale:new T.Vector2(spec.normal,spec.normal)}
 }
 return kit
}
export function roofSurfaces(){
 const tex=(metal)=>{
  const c=document.createElement('canvas');c.width=c.height=128
  const ctx=c.getContext('2d'), pixels=ctx.createImageData(128,128)
  for(let v=0;v<128;v++)for(let u=0;u<128;u++){
   const row=Math.floor(v/16),a=(u+(row%2)*13)%26
   const seam=metal?(u%16<2?43:0):((a<2?29:0)+(v%16<2?41:0))
   const grain=((u*71+v*29+(u*v)%17)%29)-14
   const profile=metal?8*Math.cos(u*Math.PI/8):7*Math.sin(a*Math.PI/13)
   const h=209-seam+grain+profile
   pixels.data.set([h,h,h,255],4*(v*128+u))
  }
  ctx.putImageData(pixels,0,0)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping
  t.repeat.setScalar(metal?.58:.83);t.anisotropy=4;return t
 }
 return [false,true].map((metal)=>{
  const map=tex(metal)
  const bumpMap=map.clone();bumpMap.colorSpace=T.NoColorSpace;bumpMap.needsUpdate=true
  return {map,bumpMap,bumpScale:metal?.038:.057,roughness:metal?.64:.90,metalness:metal?.17:0}
 })
}
export function detailGlass(color){
 const m=new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.28,metalness:.24,
  emissive:'#243541',emissiveIntensity:.24})
 // Local sky tint via a restrained view-dependent reflection; no fake interior rooms.
 m.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 outward=normalize(normal);
   vec3 gaze=normalize(vViewPosition);
   float grazing=pow(1.0-clamp(abs(dot(outward,gaze)),0.0,1.0),2.4);
   float upper=clamp(reflect(-gaze,outward).y*.5+.57,0.0,1.0);
   outgoingLight+=mix(vec3(.018,.019,.017),vec3(.12,.17,.21),upper)*(.12+grazing*.78);
   #include <opaque_fragment>`)
 }
 m.customProgramCacheKey=()=> 'styled-sky-glazing'
 return m
}

export function daylightProbe(renderer){
 const canvas=document.createElement('canvas')
 canvas.width=256;canvas.height=128
 const ctx=canvas.getContext('2d')
 const sky=ctx.createLinearGradient(0,0,0,128)
 sky.addColorStop(0,'#759cba')
 sky.addColorStop(.33,'#b2d1e3')
 sky.addColorStop(.49,'#eef0dc')
 sky.addColorStop(.51,'#92958a')
 sky.addColorStop(.83,'#5c6056')
 sky.addColorStop(1,'#555954')
 ctx.fillStyle=sky;ctx.fillRect(0,0,256,128)
 for(const [x,y,r,a] of [[46,37,19,.65],[138,25,13,.59],[208,39,21,.55]]){
  const c=ctx.createRadialGradient(x,y,1,x,y,r)
  c.addColorStop(0,'rgba(255,249,230,'+a+')');c.addColorStop(1,'rgba(255,249,230,0)')
  ctx.fillStyle=c;ctx.fillRect(x-r,y-r,2*r,2*r)
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 map.mapping=T.EquirectangularReflectionMapping
 const generator=new T.PMREMGenerator(renderer)
 const target=generator.fromEquirectangular(map)
 map.dispose();generator.dispose()
 return target
}

// Small tileable height fields: precast reveals, limestone beds, and render texture.
// Keep colour variations restrained; recessed joints are mostly roughness/depth cues.
export function facadeSurfaces(){
 const make=(kind)=>{
  const size=128, canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d'), p=ctx.createImageData(size,size), shades=new Uint8ClampedArray(size*size)
  const wrap=(v,m)=>((v%m)+m)%m
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const i=y*size+x,k=4*i,row=Math.floor(y/32)
   const noise=((x*101+y*79+(x*y*11)%83)%59)/59-.5
   const mottling=4*Math.sin(2*Math.PI*(x*2+y)/128)+3*Math.cos(2*Math.PI*(x-y*3)/128)
   const joint=kind==='concrete'?(x%64<2||y%64<2):kind==='limestone'?(y%32<2||wrap(x+row%2*32,64)<2):false
   const grain=kind==='limestone'?10:kind==='concrete'?8:14
   const rgb=246+mottling+noise*grain-(joint?18:0)
   p.data.set([rgb,rgb,rgb,255],k)
   shades[i]=191+noise*grain*2+mottling*1.4-(joint?57:0)
  }
  ctx.putImageData(p,0,0)
  const height=canvas.cloneNode()
  const h=height.getContext('2d'), hp=h.createImageData(size,size)
  for(let i=0;i<shades.length;i++){const c=shades[i];hp.data.set([c,c,c,255],4*i)}
  h.putImageData(hp,0,0)
  const upload=(c,srgb)=>{
   const t=new T.CanvasTexture(c);t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace
   t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(1/(kind==='render'?2.4:3.2));t.anisotropy=4
   return t
  }
  return {map:upload(canvas,true),bumpMap:upload(height,false),
   bumpScale:{concrete:.043,limestone:.036,render:.027}[kind],roughness:kind==='concrete'?.84:.9}
 }
 return Object.fromEntries(['concrete','limestone','render'].map(k=>[k,make(k)]))
}
