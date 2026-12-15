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
 {wall:'#cf6343',roof:'#b24e37',surface:'brick'},
 {wall:'#93b9bf',roof:'#536d86',accent:'#c6d0cd',surface:'concrete',metal:true},
 {wall:'#ead2a8',roof:'#bb6347',surface:'paving'},
 {wall:'#bf583c',roof:'#9f555b',surface:'brick'},
 {wall:'#dfbc93',roof:'#a6644a',accent:'#e6d6b8',surface:'limestone'},
 {wall:'#8da384',roof:'#517260',accent:'#cbd6bb',surface:'render',metal:true},
 {wall:'#cd8795',roof:'#ae6671',accent:'#ecd2d0',surface:'render'},
 {wall:'#a2b9cc',roof:'#677890',accent:'#d1dbd7',surface:'concrete',metal:true},
 {wall:'#efdbb7',roof:'#a26048',accent:'#efe0c1',surface:'limestone'},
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

// Color only, for the architectural view (not the analysis or planting overlays).
export const architectureLawn='#6d884b'
export const architectureCrowns=Object.freeze([
 Object.freeze(['#465e3d','#576c44','#6c7949','#57744e']),
 Object.freeze(['#435d35','#56763e','#6e884b','#475f3d']),
 Object.freeze(['#304638','#385742','#436347','#55765b']),
 Object.freeze(['#49613a','#567743','#668247','#4b6944'])
])
