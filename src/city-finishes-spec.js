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
 {wall:'#b48667',roof:'#9b5942',surface:'brick'},
 {wall:'#abbcc4',roof:'#5b6d76',accent:'#c6d0cd',surface:'concrete',metal:true},
 {wall:'#ded0b5',roof:'#a37155',surface:'paving'},
 {wall:'#ab745a',roof:'#7b4f46',surface:'brick'},
 {wall:'#dbc4a0',roof:'#8b7766',accent:'#e6d6b8',surface:'limestone'},
 {wall:'#b4c5aa',roof:'#58695d',accent:'#d1dcc1',surface:'render',metal:true},
 {wall:'#cfb8aa',roof:'#7d675f',accent:'#e2cbc0',surface:'render'},
 {wall:'#b3c3c7',roof:'#697677',accent:'#d1dbd7',surface:'concrete',metal:true},
 {wall:'#e3d2af',roof:'#817264',accent:'#efe0c1',surface:'limestone'},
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
