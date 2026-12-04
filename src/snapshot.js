const sourceSlugs={
 buildings:'2020-building-footprints',
 trees:'trees-with-species-and-dimensions-urban-forest',
 canopy:'tree-canopies-2021-urban-forest',
 roads:'road-corridors',
}
export function assertSnapshot(data){
 const require=(yes,message)=>{if(!yes)throw new TypeError('Snapshot: '+message)}
 require(data&&typeof data==='object','missing object')
 const pair=(p,limit)=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<=limit)
 require(pair(data.origin,180)&&Math.abs(data.origin[1])<=90,'invalid origin')
 require(Number.isFinite(data.half)&&data.half>0&&data.half<=10000,'invalid spatial window')
 require(typeof data.accessed==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(data.accessed)&&Number.isFinite(Date.parse(data.accessed))&&new Date(data.accessed).toISOString().slice(0,10)===data.accessed,'invalid source date')
 require(data.sources&&typeof data.sources==='object'&&Object.keys(data.sources).length===4,'expected four source layers')
 for(const [name,slug] of Object.entries(sourceSlugs)){
  const layer=data[name], metadata=data.sources[name]
  require(Array.isArray(layer)&&layer.length>0&&layer.length<=50000,name+' missing or unreasonable length')
  const expected='https://data.melbourne.vic.gov.au/explore/dataset/'+slug+'/'
  require(metadata?.url===expected&&metadata.license==='CC BY'&&typeof metadata.name==='string'&&metadata.name.length>0&&Number.isInteger(metadata.sourceRows)&&metadata.sourceRows>0,name+' missing provenance')
  if(name==='trees'){
   const ids=new Set()
   for(const t of layer){
    require(t&&typeof t.id==='string'&&t.id.length>0&&!ids.has(t.id)&&pair(t.p,data.half+0.1),'invalid or duplicate tree record')
    ids.add(t.id)
   }
   require(ids.size===metadata.sourceRows,'tree row count mismatch')
   continue
  }
  for(const feature of layer){
   require(feature&&Array.isArray(feature.rings)&&feature.rings.length>0,name+' missing polygon')
   for(const r of feature.rings){
    require(Array.isArray(r)&&r.length>=4&&r.every(p=>pair(p,data.half*5)),name+' invalid polygon coordinates')
    require(r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1],name+' open polygon')
   }
   if(name==='buildings')require(Number.isFinite(feature.h)&&feature.h>0&&Number.isFinite(feature.y)&&feature.y>=0,'invalid building height or offset')
  }
 }
 return data
}
