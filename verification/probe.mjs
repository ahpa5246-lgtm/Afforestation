import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {sunAt,buildStudy,makeOptions,plan} from '../src/model.js'

const data=JSON.parse(gunzipSync(readFileSync(new URL('../data/carlton.json.gz',import.meta.url))))
const sunSample=[]
for(const date of ['2026-01-21','2026-03-20','2026-06-21','2026-09-23','2026-12-21']){
 for(const hour of [6,8,10,12,14.5,16,18,20]){
  const {time,altitude,azimuth}=sunAt(data.origin,date,hour)
  sunSample.push({date,hour,time,elevation:altitude*180/Math.PI,azimuth:azimuth*180/Math.PI})
 }
}
const budget=8000,water=900, date='2026-01-21',hour=14.5
const sun=sunAt(data.origin,date,hour)
const study=buildStudy(data,sun)
const options=makeOptions(study,sun)
const run=(input,mode)=>{const r=plan(input,{budget,water,mode});return {area:r.area,cost:r.cost,water:r.water,picks:r.picks.map(p=>[p.i,p.k])}}
const medium=options.filter(p=>p.k===1)
const ring=[[-14,-12],[0,-12],[0,0],[-14,0],[-14,-12]]
// In this fixture the sun is due west, and a single isolated prism is level with the sampled ground.
const synthetic=buildStudy({trees:[],canopy:[],roads:[],buildings:[{rings:[ring],h:10,y:0}]},{altitude:Math.PI/4,dx:1,dz:0})
console.log(JSON.stringify({origin:data.origin,sunSample,fixture:{points:synthetic.points,shaded:synthetic.shaded},scenario:{date,hour,budget,water,study,options,greedy:run(options,'optimized'),uniform:run(options,'baseline'),mediumGreedy:run(medium,'optimized')}}))
