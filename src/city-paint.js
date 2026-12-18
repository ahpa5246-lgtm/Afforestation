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
  kind=mat.userData.cityPaintProfile??kind
  const {scale,angle,stretch,body,temperature,light,dark,slab,impasto}=surfacePaint[kind]
  mat.customProgramCacheKey=()=>key+'|carlton-oil-v1|'+kind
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
       uv.x/=${stretch.toFixed(2)};
       uv.y+=.010*sin(uv.x*9.0+uv.y*2.8)+.006*sin(uv.x*22.0);
       vec3 stroke=texture2D(vqPaintMask,uv+drift).rgb;
       vec3 dry=texture2D(vqPaintMask,vec2(uv.x*2.08,uv.y*2.66)+drift*.52).rgb;
       return stroke*.79+dry*.21;
     }`)
    .replace('#include <opaque_fragment>',`if (vqPaintMix>0.0){
     // Isolate cast shade by direct-light contribution, not by surface color.
     float direct=max(max(reflectedLight.directDiffuse.r,reflectedLight.directDiffuse.g),reflectedLight.directDiffuse.b);
     float indirect=max(max(reflectedLight.indirectDiffuse.r,reflectedLight.indirectDiffuse.g),reflectedLight.indirectDiffuse.b);
     float tint=1.0-smoothstep(.06,.46,direct/max(direct+indirect,1e-4));
     outgoingLight*=mix(vec3(1.045,1.005,.962),vec3(.82,.86,1.15),tint*.84);
    }
    #include <opaque_fragment>`)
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
      float value=(b.r-.49)*1.57+(b.b-.50)*.40;
      float ridge=(b.b-b.g*.66-.15)*${impasto.toFixed(2)};
      float bias=(b.g-.50)*${temperature.toFixed(2)};
      vec3 raw=diffuseColor.rgb;
      float reflectance=.20+.80*dot(raw,vec3(.2126,.7152,.0722));
      vec3 warmed=raw*vec3(1.08,1.00,.91)+vec3(${light})*.46*reflectance;
      vec3 cooled=raw*vec3(.62,.68,.80)+vec3(${dark})*.24*reflectance;
      vec3 paint=mix(raw,warmed,clamp(value*1.18+max(bias,0.0)*.64,0.0,.70));
      paint=mix(paint,cooled,clamp(-value*1.12+max(-bias,0.0)*.56,0.0,.70));
      paint*=1.0+value*${body.toFixed(2)}*.53+ridge;
      ${slab?`// Draw illustrative slab joints, not paving surveyed on site.
      vec2 tile=vqPaintPosition.xz/vec2(.91,.64);
      tile.x+=mod(floor(tile.y),2.0)*.46;
      vec2 cell=floor(tile);
      float hue=fract(sin(dot(cell,vec2(125.1,87.3)))*4836.15);
      vec2 inner=fract(tile);
      vec2 lip=min(inner,1.0-inner);
      float edge=min(lip.x,lip.y);
      float joint=(1.0-smoothstep(.006,.025,edge))*w.y;
      float visible=1.0-smoothstep(.13,.56,max(fwidth(tile.x),fwidth(tile.y)));
      vec3 tileTone=mix(vec3(.69,.60,.67),vec3(1.14,1.07,.99),hue);
      float edgeLight=(1.0-smoothstep(.014,.041,inner.y))*visible*w.y;
      paint*=mix(vec3(1.0),tileTone*(1.0-joint*.37),visible*w.y*.94);
      paint+=vec3(.047,.030,.015)*edgeLight;`:''}
      diffuseColor.rgb=mix(raw,max(vec3(0.0),paint),vqPaintMix);
     }`)
    .replace('#include <opaque_fragment>',`if (vqPaintMix>0.0){
     // Isolate cast shade by direct-light contribution, not by surface color.
     float direct=max(max(reflectedLight.directDiffuse.r,reflectedLight.directDiffuse.g),reflectedLight.directDiffuse.b);
     float indirect=max(max(reflectedLight.indirectDiffuse.r,reflectedLight.indirectDiffuse.g),reflectedLight.indirectDiffuse.b);
     float tint=1.0-smoothstep(.06,.46,direct/max(direct+indirect,1e-4));
     outgoingLight*=mix(vec3(1.045,1.005,.962),vec3(.82,.86,1.15),tint*.84);
    }
    #include <opaque_fragment>`)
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
