// Export production model outputs only; the independent oracle lives in Python/GEOS.
import fs from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {sunAt,buildStudy} from '../src/model.js'
const data=JSON.parse(gunzipSync(fs.readFileSync(new URL('../data/carlton.json.gz',import.meta.url))))
// Preserve the same geometry, exclusions, and SunCalc clock, but remove canopy
// from both runs to isolate the building-shadow equation being tested.
const rows=[]
const windows=[['Argyle Square',0,0],['west',-100,0],['east',100,0],['north',0,-100],['south',0,100]]
const dates=['2026-01-17','2026-04-14','2026-07-08','2026-10-09']
for(const [window,dx,dz] of windows){
 const toLocal=p=>[p[0]-dx,p[1]-dz]
 const toWorld=p=>[p[0]+dx,p[1]+dz]
 const move=b=>({...b,rings:b.rings.map(r=>r.map(toLocal))})
 const buildingOnly={...data,buildings:data.buildings.map(move),roads:data.roads.map(move),trees:data.trees.map(t=>({...t,p:toLocal(t.p)})),canopy:[]}
 const previous={...buildingOnly,buildings:buildingOnly.buildings.map(b=>({...b,h:b.h+(b.y||0),y:0}))}
 for(const date of dates)for(const hour of (window==='Argyle Square'?[9,11.5,14,16]:[9,16])){
  const sun=sunAt(data.origin,date,hour)
  const corrected=buildStudy(buildingOnly,sun),old=buildStudy(previous,sun)
  if(JSON.stringify(corrected.points)!==JSON.stringify(old.points))throw Error('Study points changed')
  rows.push({window,offsetM:[dx,dz],date,hour,sun,points:corrected.points.map(toWorld),corrected:corrected.shaded,previous:old.shaded})
 }
}
console.log(JSON.stringify(rows))
