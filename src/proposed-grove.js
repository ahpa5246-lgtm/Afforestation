import * as T from 'three'
import {createBrushCrown} from './brush-crown.js'
import {treeVisualSeed} from './tree-forms.js'

// Illustrations only. Each band: height, spread, crown width/depth, clusters.
// Geographic positions and modeled crown envelopes come from the chosen plan.
const forms={
 'Allocasuarina verticillata':{seed:74,bark:'#746054',leaf:'#888d6a',lean:.18,bands:[[.59,.45,.25,3],[.76,.34,.27,3],[.89,.03,.27,1]]},
 'Eucalyptus leucoxylon':{seed:149,bark:'#d0bba5',leaf:'#aabea7',lean:.34,bands:[[.65,.35,.34,3],[.79,.43,.29,4],[.88,.21,.28,2]]},
 'Eucalyptus sideroxylon':{seed:427,bark:'#634d41',leaf:'#9eaf8b',lean:.24,bands:[[.58,.51,.35,4],[.75,.44,.36,5],[.88,.16,.36,2]]},
}
const rough=(color,other={})=>new T.MeshStandardMaterial({color,roughness:.88,...other})
const up=new T.Vector3(0,1,0)
const floor=.24

export function proposedGrove(picks){
 const grove=new T.Group()
 if(!picks.length)return grove
 const stem=new T.CylinderGeometry(.63,1,1,8)
 const mark=new T.RingGeometry(.70,.90,32)
 const brass=new T.MeshBasicMaterial({color:'#ffd968',side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2})
 const art=new Map()
 for(const {p:[x,z],profile:{radius:r,height:h},siteId,species} of picks){
  const form=forms[species]
  if(!form)throw new RangeError('Unknown proposal tree form')
  if(!art.has(species))art.set(species,{
   shape:createBrushCrown(form.seed,38),bark:rough(form.bark),leaves:rough(form.leaf,{side:T.DoubleSide,vertexColors:true})
  })
  const {shape,bark,leaves}=art.get(species)
  const tree=new T.Group();grove.add(tree);tree.position.set(x,floor,z);tree.userData={species,siteId}
  const angle=treeVisualSeed(`${x},${z}`)/2**32*Math.PI*2
  const probe=(v,y)=>new T.Vector3(v*Math.cos(angle),y,v*Math.sin(angle))
  const knee=probe(form.lean*.52,h*.36),fork=probe(form.lean,h*.58)
  function branch(from,to,width){
   const m=new T.Mesh(stem,bark),d=to.clone().sub(from)
   m.position.copy(from).lerp(to,.5);m.scale.set(width,d.length(),width)
   m.quaternion.setFromUnitVectors(up,d.normalize());m.name='branch';m.castShadow=true;tree.add(m)
  }
  branch(new T.Vector3(0,0,0),knee,r*.085);branch(knee,fork,r*.059)
  form.bands.forEach(([level,spread,width,count],band)=>{
   for(let j=0;j<count;j++){
    const theta=angle+j*Math.PI*2/count+band*1.17
    const v=new T.Vector3(Math.cos(theta)*r*spread+fork.x*.35,h*(level+Math.sin(theta*2)*.027),Math.sin(theta)*r*spread+fork.z*.35)
    const elbow=fork.clone().lerp(v,.53).add(new T.Vector3(0,-h*.06,0))
    if(j%2===0){branch(fork,elbow,r*.031);branch(elbow,v,r*.019)}
    const leaf=new T.Mesh(shape,leaves);leaf.name='painted foliage';leaf.position.copy(v)
    leaf.rotation.set(.2*Math.sin(theta),theta,.17*Math.cos(theta))
    leaf.scale.set(r*width,h*(band===2?.10:.13),r*width*(species==='Allocasuarina verticillata'?.66:.87))
    leaf.castShadow=true;leaf.receiveShadow=true;tree.add(leaf)
   }
  })
  const pin=new T.Mesh(mark,brass);pin.name='Proposed site marker';pin.rotation.x=-Math.PI/2;pin.position.y=.025;tree.add(pin)
 }
 return grove
}
