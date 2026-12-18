import {CanvasTexture,RepeatWrapping} from 'three'

// The RGB channels carry value, temperature and raised paint. This is a
// deterministic, repeatable pigment field, not a flat picture of Carlton.
export const surfacePaint=Object.freeze({
 city:Object.freeze({scale:.42,angle:.57,stretch:1.12,body:1.48,temperature:1.25,impasto:.28,light:'1.00,.49,.18',dark:'.43,.23,.38'}),
 street:Object.freeze({scale:.51,angle:.33,stretch:1.26,body:1.21,temperature:1.10,impasto:.23,light:'.77,.66,.44',dark:'.20,.30,.48'}),
 paving:Object.freeze({scale:.63,angle:.39,stretch:1.34,body:.91,temperature:1.08,impasto:.28,slab:true,light:'.98,.65,.36',dark:'.39,.34,.60'}),
 tarmac:Object.freeze({scale:.42,angle:-.06,stretch:2.32,body:1.23,temperature:1.05,impasto:.21,light:'.52,.39,.45',dark:'.22,.29,.69'}),
 foliage:Object.freeze({scale:.69,angle:.70,stretch:1.36,body:1.18,temperature:1.20,impasto:.26,light:'.87,.79,.24',dark:'.18,.42,.43'})
})
export function strokeField(seed=500,size=256){
 let state=seed>>>0
 const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 const recipe=[
  ['glaze',42,34,78,8,23,.38,.79],
  ['body',122,19,48,6,17,.64,.98],
  ['bristle',152,12,39,.36,2,.36,.76]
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
    edge:random(),bristles:layer==='body'?Math.floor(4+random()*10):0,a:fade+(opaque-fade)*random(),color:`rgb(${r},${g},${b})`}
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
   ctx.lineTo(-w*.49,h*.08);ctx.closePath();ctx.fill()
   if(d.bristles){
    ctx.clip()
    for(let i=0;i<d.bristles;i++){
     const t=i/(d.bristles-1)-.5, damp=Math.sin(i*2.77+d.edge*17)
     ctx.strokeStyle=i%3===0?'rgb(242,184,231)':'rgb(48,121,74)'
     ctx.globalAlpha=(.12+.18*Math.abs(damp))*d.a
     ctx.lineWidth=.34+.39*Math.abs(damp)
     ctx.beginPath();ctx.moveTo(-w*(.48-.08*damp),t*h)
     ctx.quadraticCurveTo(w*.03,t*h+h*.11,w*(.48+.08*damp),t*h+h*.045)
     ctx.stroke()
    }
   }
   ctx.restore()
  }
 }
 const t=new CanvasTexture(c)
 t.name='Carlton dry-brush pigment atlas';t.wrapS=t.wrapT=RepeatWrapping;t.anisotropy=3
 return t
}
