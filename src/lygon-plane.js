import {softenContour} from './painterly-contour.js'
import {BufferGeometry,Float32BufferAttribute,Color,Vector3,Quaternion} from 'three'
import {Tree} from './vendor/ez-tree.js'
import {finishBrushCrown} from './brush-crown.js'

export const planeTreeId='1023114'
export const planeStudyEnabled=search=>new URLSearchParams(search).get('tree-study')==='1'
export const isPlaneSpecimen=t=>t.id===planeTreeId&&/^Platanus\b/i.test(t.species??'')
const point=(p,x,y,z)=>new Vector3(x,y,z).applyQuaternion(p)
const pigment=['#415837','#537543','#6b8742','#8ba14d','#b1b454','#d4c36b'].map(x=>new Color(x))
const barkPigment=['#5e5445','#827359','#9c9074','#b2a58c'].map(x=>new Color(x))
const inkLight=new Vector3(-.66,.66,.35).normalize()
const mix=(a,b,t)=>a+(b-a)*t
const noise=i=>{const v=Math.sin(17.81+i*91.183)*43758.5453;return v-Math.floor(v)}
// Palmately lobed leaf, with gaps between the major lobes. Each outline
// projects from an existing terminal twig, not from a volume around the tree.
const rim=softenContour([[0,0],[-.27,.12],[-.55,.31],[-.37,.34],[-.63,.69],[-.27,.57],[-.23,.76],
 [0,1], [.13,.77],[.22,.55],[.61,.71],[.38,.35],[.55,.29],[.24,.13]],.20)

export function buildPlaneGeometry(seed=19178){
 const model=new Tree(),o=model.options
 o.seed=seed
 Object.assign(o.branch,{
  levels:3,children:{0:6,1:4,2:3},angle:{1:72,2:53,3:47},
  length:{0:4.45,1:3.10,2:1.45,3:.76},radius:{0:.145,1:.84,2:.68,3:.74},
  start:{1:.48,2:.22,3:.26},gnarliness:{0:.071,1:.135,2:.086,3:.035},
  sections:{0:9,1:6,2:4,3:3},
 })
 Object.assign(o.leaves,{count:10,start:.18,size:.245,sizeVariance:.48,angle:58})
 const {branches:wood,leaves:quads}=model.createGeometry({segmentFactor:.76,leafStride:2})
 quads.dispose()
 const scaleY=.79,wp=wood.attributes.position
 // A broad upper crown without enlarging the measured trunk base. The same
 // transform is applied to branch positions and to each leaf's anchor.
 const flare=y=>1+.22*Math.min(1.1,Math.max(0,y*.137))
 for(let i=0;i<wp.count;i++){
  const y=wp.getY(i),spread=flare(y)
  wp.setXYZ(i,wp.getX(i)*spread,y*scaleY,wp.getZ(i)*spread)
 }
 wood.computeVertexNormals()
 const bark=[]
 for(let i=0;i<wp.count;i++){
  const x=wp.getX(i),y=wp.getY(i),z=wp.getZ(i)
  const w=.61*Math.sin(4.6*x+2.3*z+4*y)+.39*Math.cos(13*x-11*z+8*y)
  const c=barkPigment[Math.max(0,Math.min(3,Math.floor((w*.5+.5)*4)))]
  bark.push(c.r,c.g,c.b)
 }
 wood.setAttribute('color',new Float32BufferAttribute(bark,3))
 wood.computeBoundingBox()
 const positions=[],normals=[],colors=[],brush=[]
 const q=new Quaternion(),stem=new Vector3(),norm=new Vector3(),tone=new Color()
 for(let i=0;i<model.skeleton.leaves.length;i++){
  const twig=model.skeleton.leaves[i]
  q.setFromEuler(twig.orientation)
  stem.copy(twig.origin);const spread=flare(stem.y);stem.x*=spread;stem.z*=spread;stem.y*=scaleY
  const random=noise(seed+i)
  const s=twig.size*mix(.97,1.27,random)
  const at=(x,y,z)=>{
   const p=point(q,x*s,y*s,z*s)
   p.y*=scaleY
   return p.add(stem)
  }
  const mid=at(.012,.40,.15)
  const edge=rim.map(([x,y],j)=>at(x,y,.085*Math.sin(j*2.1)*y))
  const face=point(q,0,0,1).normalize()
  const exposure=.40*Math.abs(face.dot(inkLight))+.29*Math.max(0,stem.y/9)+.23*random
  const leave=(p,u,v)=>{
   const f=Math.max(0,Math.min(5,(exposure+u*.072+v*.089)*5))
   const k=Math.floor(f)
   tone.copy(pigment[k]).lerp(pigment[Math.min(5,k+1)],f-k)
   norm.copy(point(q,-u*.19,-(v-.38)*.15,-1)).normalize()
   positions.push(p.x,p.y,p.z);normals.push(norm.x,norm.y,norm.z)
   colors.push(tone.r,tone.g,tone.b)
   brush.push(u,v,1+random)
  }
  for(let j=0;j<rim.length;j++){
   const k=(j+1)%rim.length
   leave(mid,0,.4);leave(edge[j],...rim[j]);leave(edge[k],...rim[k])
  }
 }
 const leaf=new BufferGeometry()
 for(const [name,data] of [['position',positions],['normal',normals],['color',colors],['brushLocal',brush]])
  leaf.setAttribute(name,new Float32BufferAttribute(data,3))
 leaf.computeBoundingBox()
 return {wood,leaf,branches:model.skeleton.branches.length,leaves:model.skeleton.leaves.length}
}

export function createPlaneSpecimen(Tree3,record){
 const shape=buildPlaneGeometry(),group=new Tree3.Group()
 group.name='London plane · municipal ID '+record.id
 const wood=new Tree3.Mesh(shape.wood,new Tree3.MeshStandardMaterial({vertexColors:true,roughness:.96}))
 const leafMat=finishBrushCrown(new Tree3.MeshStandardMaterial({vertexColors:true,side:Tree3.DoubleSide,roughness:.94,emissive:'#425531',emissiveIntensity:.23}))
 const leaf=new Tree3.Mesh(shape.leaf,leafMat)
 leafMat.userData.authoredPaint=true
 wood.castShadow=true;wood.receiveShadow=true
 leaf.castShadow=true;leaf.receiveShadow=true
 group.add(wood,leaf)
 group.position.set(record.p[0],.305,record.p[1])
 group.userData={id:record.id,branches:shape.branches,leaves:shape.leaves}
 group.showFoliage=on=>{leaf.visible=on}
 return group
}
