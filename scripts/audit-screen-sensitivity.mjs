import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {buildStudy, makeOptions, plan, sunAt} from '../src/model.js'

const data=JSON.parse(gunzipSync(readFileSync(new URL('../data/carlton.json.gz',import.meta.url))))
const sun=sunAt(data.origin,'2026-01-21',14.5)
const study=buildStudy(data,sun)
const opts=makeOptions(study,sun)
const receivers=study.points.flatMap((p,i)=>study.shaded[i]?[]:[{p,i}])
const matrix=JSON.parse(readFileSync(0,'utf8'))
const memo=new Map()
const caps={budget:8000,water:350}
console.log(JSON.stringify(matrix.map(([crown,cost,water])=>{
 const k=crown.toFixed(10)
 if(!memo.has(k))memo.set(k,opts.map(o=>{
  const radius=o.profile.radius*crown
  const [x,z]=o.c
  const covers=receivers.flatMap(({p:[a,b],i})=>(a-x)**2+(b-z)**2<=radius**2?[i]:[])
  return {...o,covers,profile:{...o.profile,radius}}
 }))
 const scaled=memo.get(k).map(o=>({...o,profile:{...o.profile,
  cost:Math.ceil(o.profile.cost*cost-1e-9),water:Math.ceil(o.profile.water*water-1e-9)}}))
 return plan(scaled,caps).area
})))
