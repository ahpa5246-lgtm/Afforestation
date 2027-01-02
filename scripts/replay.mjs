import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {sunAt,buildStudy,makeOptions,plan,cell,compatible} from '../src/model.js'

const raw=readFileSync(new URL('../public/data/carlton.json',import.meta.url))
const city=JSON.parse(raw)
const key=o=>JSON.stringify([o.p,o.k])
function frame(date,hour){
  const sun=sunAt(city.origin,date,hour)
  const study=buildStudy(city,sun)
  if(study.noSun) throw Error('Expected daylight')
  const options=makeOptions(study,sun)
  return {date,hour,options,lookup:new Map(options.map(o=>[key(o),o]))}
}
const frames=months=>months.flatMap(month=>[10,12,14.5].map(hour=>frame('2026-'+month+'-21',hour)))
const train=frames(['01','04','07','10'])
const holdout=frames(['02','05','08','11'])
const reference=train[2]
function area(picks,f){
  return new Set(picks.flatMap(o=>f.lookup.get(key(o)).covers)).size*cell**2
}
// Pool cell/time pairs so overlap is deducted separately at each time.
const pooled=reference.options.map(o=>({...o,covers:train.flatMap((f,i)=>
  f.lookup.get(key(o)).covers.map(j=>i+'/'+j))}))
// Relocate one tree per step. Strict improvement on a finite grid prevents cycles.
function relocate(seed){
  const picks=[...seed.picks]
  let score=new Set(picks.flatMap(o=>o.covers)).size
  while(true){
    let move
    for(const [i,tree] of picks.entries()){
      const others=picks.filter((_,j)=>i!==j)
      const base=new Set(others.flatMap(o=>o.covers))
      for(const o of pooled){
        if(o.k!==tree.k||!others.every(q=>compatible(q,o))) continue
        const total=base.size+o.covers.filter(id=>!base.has(id)).length
        if(total>score){
          score=total
          move={i,o}
        }
      }
    }
    if(!move) return {picks,cost:seed.cost,water:seed.water}
    picks[move.i]=move.o
  }
}
const trials=[]
for(const budget of [750,1500,4000,8000,12000]){
  for(const water of [0,110,220,350,500,900,1500]){
    const caps={budget,water}
    const strategies={
      uniform:plan(reference.options,{...caps,mode:'baseline'}),
      medium:plan(reference.options.filter(o=>o.k===1),caps),
      snapshot:plan(reference.options,caps),
      seasonal:plan(pooled,caps)
    }
    strategies.relocated=relocate({...strategies.snapshot,picks:strategies.snapshot.picks.map(o=>pooled.find(q=>key(q)===key(o)))})
    const plans=Object.entries(strategies).map(([name,p])=>({
      name,cost:p.cost,water:p.water,sites:p.picks.map(o=>[...o.p,o.profile.name]),
      designTotal:train.reduce((sum,f)=>sum+area(p.picks,f),0),
      areas:holdout.map(f=>area(p.picks,f))
    }))
    trials.push({...caps,plans})
  }
}
const times=frames=>frames.map(({date,hour})=>[date,hour])
writeFileSync(new URL('../public/research/trials.json',import.meta.url),JSON.stringify({
  snapshot:createHash('sha256').update(raw).digest('hex'),origin:city.origin,
  design:times(train),evaluation:times(holdout),trials
},null,1)+'\n')
