import fs from 'node:fs'
import {performance} from 'node:perf_hooks'
import {sunAt,buildStudy,makeOptions,plan} from '../src/model.js'
const data=JSON.parse(fs.readFileSync(new URL('../public/data/carlton.json',import.meta.url)))
const results=[]
for(const date of ['2026-01-21','2026-04-21','2026-07-21','2026-10-21']){
 for(const hour of [10,12,14.5]){
  const t=performance.now()
  const sun=sunAt(data.origin,date,hour), study=buildStudy(data,sun), opts=makeOptions(study,sun)
  for(const [budget,water] of [[4000,400],[8000,900]]){
   const g=plan(opts,{budget,water}),u=plan(opts,{budget,water,mode:'baseline'})
   results.push({date,hour,budget,water,greedy_m2:g.area,uniform_m2:u.area,model_and_plans_ms:Math.round(performance.now()-t)})
  }
 }
}
const initial=results.find(r=>r.date==='2026-01-21'&&r.hour===14.5&&r.budget===8000)
console.log(JSON.stringify({initial,greedyWins:results.filter(r=>r.greedy_m2>r.uniform_m2).length,ties:results.filter(r=>r.greedy_m2===r.uniform_m2).length,uniformWins:results.filter(r=>r.greedy_m2<r.uniform_m2).length,results},null,2))
