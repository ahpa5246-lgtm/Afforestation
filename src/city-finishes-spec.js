export const surfaceKit=Object.freeze({
 asphalt:{metres:3.4,normal:.67},
 brick:{metres:2.25,normal:.74},
 paving:{metres:3.2,normal:.52}
})
export function wallUV([x,y,z],[nx,,nz]){
 return [Math.abs(nx)>Math.abs(nz)?z:x,y]
}
export const trimDepth=(near,tower)=>near?(tower?.115:.24):0

// Design finishes, not material attributes from the municipal footprint records.
export const facadeFinishes=Object.freeze([
 {wall:'#c87f5b',roof:'#ad583e',surface:'brick'},
 {wall:'#93b9bf',roof:'#536d86',accent:'#c6d0cd',surface:'concrete',metal:true},
 {wall:'#f0d2a2',roof:'#aa7250',surface:'paving'},
 {wall:'#b87560',roof:'#885568',surface:'brick'},
 {wall:'#e5bc88',roof:'#94755d',accent:'#e6d6b8',surface:'limestone'},
 {wall:'#aec3a0',roof:'#55796e',accent:'#d1dcc1',surface:'render',metal:true},
 {wall:'#d9a58a',roof:'#916e69',accent:'#e2cbc0',surface:'render'},
 {wall:'#a2b9cc',roof:'#677890',accent:'#d1dbd7',surface:'concrete',metal:true},
 {wall:'#ecd7ae',roof:'#8b7664',accent:'#efe0c1',surface:'limestone'},
])
const cool=[1,5,7], warm=[4,6,8]
export function facadeFinishIndex(seed){
 const original=seed%5
 const variation=Math.floor(seed/5)%3
 return original===1?cool[variation]:original===4?warm[variation]:original
}
export function facadeCourses(close,surface,height,storey,opening){
 if(!close||!['concrete','limestone','render'].includes(surface)||height<6.3)return []
 const depth={concrete:.16,limestone:.21,render:.105}[surface],bands=[]
 for(let low=1.04+opening+.30;low+.13<height-.65&&bands.length<5;low+=storey)
  bands.push([low,low+.13,depth])
 return bands
}
