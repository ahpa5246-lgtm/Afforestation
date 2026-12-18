import {CanvasTexture,RepeatWrapping} from 'three'

// The RGB channels carry value, temperature and raised paint. This is a
// deterministic, repeatable pigment field, not a flat picture of Carlton.
export const surfacePaint=Object.freeze({
 city:Object.freeze({scale:.39,angle:.54,body:1.14,temperature:1.16,light:'1.00,.47,.17',dark:'.33,.25,.42'}),
 street:Object.freeze({scale:.31,angle:-.43,body:1.04,temperature:.96,light:'.91,.73,.48',dark:'.27,.29,.52'}),
 foliage:Object.freeze({scale:.74,angle:.64,body:1.02,temperature:1.13,light:'.87,.91,.27',dark:'.18,.39,.36'})
})
export function strokeField(seed=500,size=256){
 let state=seed>>>0
 const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 const recipe=[
  ['glaze',42,29,63,8,20,.30,.72],
  ['body',120,15,42,5,15,.56,.95],
  ['bristle',145,9,36,.34,2,.28,.69]
 ]
 const washed=[
  [36,64,150],[70,93,208],[100,155,70],[121,183,172],
  [163,164,212],[182,204,231],[232,220,242],[213,146,211],
  [103,68,135],[185,115,233]
 ]
 return recipe.flatMap(([layer,count,min,max,thin,thick,fade,opaque])=>
  Array.from({length:count},()=>{
   const x=random()*size,y=random()*size,w=min+(max-min)*random()
   const h=Math.min(w*.62,thin+(thick-thin)*random())
   const [r,g,b]=washed[Math.floor(random()*washed.length)]
   return {layer,x,y,w,h,angle:-.3+(random()-.5)*1.12,
    edge:random(),a:fade+(opaque-fade)*random(),color:`rgb(${r},${g},${b})`}
  }))
}
export function makePigmentAtlas(){
 const size=256,c=document.createElement('canvas')
 c.width=c.height=size
 const ctx=c.getContext('2d')
 ctx.fillStyle='rgb(128,128,100)';ctx.fillRect(0,0,size,size)
 for(const d of strokeField(500,size)){
  const {x,y,w,h}=d
  for(const dx of [-size,0,size])for(const dy of [-size,0,size]){
   if(x+dx+w<0||x+dx-w>size||y+dy+w<0||y+dy-w>size)continue
   ctx.save();ctx.translate(x+dx,y+dy);ctx.rotate(d.angle)
   ctx.globalAlpha=d.a;ctx.fillStyle=d.color
   ctx.beginPath()
   ctx.moveTo(-w*.5,-h*.23)
   ctx.lineTo(-w*.43,-h*.43)
   ctx.quadraticCurveTo(-w*.04,-h*.66,w*.37,-h*.41)
   ctx.lineTo(w*.5,-h*(.15+.16*d.edge));ctx.lineTo(w*.46,h*.05)
   ctx.lineTo(w*.38,h*.13);ctx.lineTo(w*.46,h*.2);ctx.lineTo(w*.37,h*.38)
   ctx.quadraticCurveTo(-w*.02,h*.55,-w*.45,h*.32)
   ctx.lineTo(-w*.49,h*.08);ctx.closePath();ctx.fill();ctx.restore()
  }
 }
 const t=new CanvasTexture(c)
 t.name='Carlton dry-brush pigment atlas';t.wrapS=t.wrapT=RepeatWrapping;t.anisotropy=3
 return t
}
