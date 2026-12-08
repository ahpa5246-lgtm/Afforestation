import * as T from 'three'
import {windAt,windTracer} from './scene-motion.js'

// A single dynamic Points buffer, adapting the architecture of the MIT Three.js
// custom-attributes example. Positions are local, decorative and deterministic.
function pointCloud(count,leaf=false){
 const xyz=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 const params=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 const g=new T.BufferGeometry()
 g.setAttribute('position',xyz);g.setAttribute('particle',params)
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,
  blending:leaf?T.NormalBlending:T.AdditiveBlending,uniforms:{uScale:{value:1},uLeaf:{value:leaf}},
  vertexShader:`
   uniform float uScale;
   attribute vec3 particle;
   varying vec3 v;
   void main(){
    v=particle;
    vec4 view=modelViewMatrix*vec4(position,1.0);
    gl_Position=projectionMatrix*view;
    gl_PointSize=clamp(v.y * uScale,1.0,14.0);
   }`,
  fragmentShader:`
   uniform bool uLeaf;
   varying vec3 v;
   void main(){
    vec2 p=(gl_PointCoord-.5)*2.;
    float c=cos(v.z),s=sin(v.z);
    vec2 q=mat2(c,-s,s,c)*p;
    if(uLeaf){
     float r=length(q*vec2(1.0,3.6));
     float a=(1.-smoothstep(.40,1.,r))*v.x;
     gl_FragColor=vec4(mix(vec3(.24,.48,.16),vec3(.76,.87,.42),smoothstep(-.4,.3,q.y)),a);
    }else{
     float r=length(p);
     float glow=(1.-smoothstep(.07,1.,r))*.42;
     float core=1.-smoothstep(.02,.39,abs(q.x)*.85+abs(q.y));
     gl_FragColor=vec4(mix(vec3(1.,.30,.035),vec3(1.,.94,.49),core),v.x*(glow+core*.58));
    }
   }`})
 const mesh=new T.Points(g,m);mesh.frustumCulled=false
 const set=(i,p,size,alpha)=>{xyz.setXYZ(i,p.x,p.y,p.z);params.setXYZ(i,alpha,size,p.phase||i*2.399)}
 const flush=()=>{xyz.needsUpdate=true;params.needsUpdate=true}
 return {mesh,set,flush,scale:v=>m.uniforms.uScale.value=v}
}
function streamers(count){
 const stations=9, span=stations*2
 const pos=new T.BufferAttribute(new Float32Array(count*span*3),3).setUsage(T.DynamicDrawUsage)
 const alpha=new T.BufferAttribute(new Float32Array(count*span),1).setUsage(T.DynamicDrawUsage)
 const g=new T.BufferGeometry(), index=[]
 g.setAttribute('position',pos);g.setAttribute('alpha',alpha)
 for(let i=0;i<count;i++)for(let j=0;j<stations-1;j++){
  const k=i*span+j*2;index.push(k,k+1,k+2,k+1,k+3,k+2)
 }
 g.setIndex(index)
 const material=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
  vertexShader:`attribute float alpha; varying float vAlpha;
   void main(){vAlpha=alpha;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying float vAlpha;
   void main(){gl_FragColor=vec4(.76,.92,.91,vAlpha);}`})
 const mesh=new T.Mesh(g,material);mesh.frustumCulled=false
 const update=(time,aerial)=>{
  for(let i=0;i<count;i++){
   const head=windTracer(time,i,'ribbon')
   for(let j=0;j<stations;j++){
    const f=j/(stations-1),p=windTracer(time-f*(aerial?2.15:1.15),i,'ribbon')
    if(p.life>head.life)Object.assign(p,{...head,alpha:0})
    const a=i*span+j*2, w=Math.sin(Math.PI*f)*(aerial?.65:.135)
    const h=p.y+Math.sin(f*3.14+i*.22)*w
    pos.setXYZ(a,p.x-.51*w,h,p.z-.86*w)
    pos.setXYZ(a+1,p.x+.51*w,h+.10*w,p.z+.86*w)
    const val=p.alpha*Math.sin(Math.PI*f)*(aerial?.42:.16)
    alpha.setX(a,val);alpha.setX(a+1,val*.52)
   }
  }
  pos.needsUpdate=true;alpha.needsUpdate=true
 }
 return {mesh,update}
}
export function atmosphere(birds){
 const root=new T.Group(), leafCount=120, embersPerWing=6
 const leaves=pointCloud(leafCount,true),embers=pointCloud(birds*embersPerWing),wind=streamers(28)
 root.add(leaves.mesh,wind.mesh,embers.mesh)
 return {root,embers:birds*embersPerWing,leaves:leafCount,
  update(time,aerial,pixelRatio,history){
   leaves.scale(pixelRatio*(aerial?2.6:4.7))
   embers.scale(pixelRatio*(aerial?3.0:3.7))
   for(let i=0;i<leafCount;i++){
    const p=windTracer(time,i,'leaf')
    leaves.set(i,p,.8+(i%7)*.13,p.alpha*(aerial?.64:.77))
   }
   for(let i=0;i<birds;i++)for(let k=0;k<embersPerWing;k++){
    const length=.8+((i*17)%7)*.04
    const age=((time+k/embersPerWing*length+i*.17)%length+length)%length
    const past=history(i,age), gust=windAt(time-age,past.x,past.z)
    const spread=(k%3-1)*.85*age, back=(aerial?.83:.3)+age*.8
    const p={x:past.x-Math.sin(past.yaw)*back+Math.cos(past.yaw)*spread+gust*age*.9,
     y:past.y+.04+(k%2)*age*.35-age*age*1.05,
     z:past.z-Math.cos(past.yaw)*back-Math.sin(past.yaw)*spread-gust*age*.55}
    embers.set(i*embersPerWing+k,p,.68+((k+i*2)%7)*.078,.94*(1-age/length)**2)
   }
   leaves.flush();embers.flush();wind.update(time,aerial)
  }}
}
