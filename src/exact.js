import {cell} from './model.js'

const fitsPair=(a,b)=>a.i!==b.i&&Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1])>=Math.max(8,.85*(a.profile.radius+b.profile.radius))
const empty=()=>({picks:[],covered:[],area:0,cost:0,water:0})
const positiveInt=x=>Number.isSafeInteger(x)&&x>0
const lpNumber=x=>Number.isFinite(x)&&x>=0&&x<=1e9

export function makeLP(options,limits){
 if(!lpNumber(limits.budget)||!lpNumber(limits.water))throw new Error('Invalid limits')
 const opts=options.filter(o=>o.covers.length&&o.profile.cost<=limits.budget&&o.profile.water<=limits.water)
 if(opts.some(o=>!positiveInt(o.profile.cost)||!positiveInt(o.profile.water)||!Number.isFinite(o.profile.radius)||o.profile.radius<=0||!Array.isArray(o.p)||o.p.length!==2||!o.p.every(Number.isFinite)||!Number.isInteger(o.i)||o.i<0||!o.covers.every(x=>Number.isInteger(x)&&x>=0)))throw new Error('Invalid candidate matrix')
 const cells=new Map()
 for(const [i,o] of opts.entries())for(const id of new Set(o.covers)){
  if(!cells.has(id))cells.set(id,[])
  cells.get(id).push('x'+i)
 }
 const groups=new Map()
 for(const membership of cells.values()){const key=membership.join(' - ');groups.set(key,(groups.get(key)??0)+1)}
 if(!groups.size)return {opts,lp:null}
 const budget=opts.map((o,i)=>o.profile.cost+' x'+i).join(' + ')
 const water=opts.map((o,i)=>o.profile.water+' x'+i).join(' + ')
 const goal=Array.from(groups.values(),(n,i)=>n+' z'+i).join(' + ')
 const rows=['Maximize','coverage: '+goal,'Subject To','budget: '+budget+' <= '+limits.budget,'water: '+water+' <= '+limits.water]
 for(const [i,key] of [...groups.keys()].entries())rows.push('cover'+i+': z'+i+' - '+key+' <= 0')
 for(let i=0;i<opts.length;i++)for(let j=0;j<i;j++)if(!fitsPair(opts[i],opts[j]))rows.push('pair'+i+'_'+j+': x'+i+' + x'+j+' <= 1')
 rows.push('Binary',opts.map((_,i)=>' x'+i).join('\n'),Array.from(groups,(_,i)=>' z'+i).join('\n'),'End')
 return {opts,lp:rows.join('\n')+'\n'}
}

export function solveExact(solver,options,limits){
 const {opts,lp}=makeLP(options,limits)
 if(!lp)return {state:'optimal',plan:empty(),reason:'No affordable options with new shade'}
 const result=solver.solve(lp,{output_flag:false,time_limit:14,mip_rel_gap:0,mip_abs_gap:0})
 if(result.Status!=='Optimal')return {state:'unverified',reason:String(result.Status??'No solver status')}
 const picks=opts.filter((_,i)=>{
  const x=result.Columns?.['x'+i]?.Primal
  if(typeof x!=='number'||Math.min(Math.abs(x),Math.abs(x-1))>1e-5)throw Error('Solver returned an invalid binary variable')
  return x>.5
 })
 const unique=xs=>new Set(xs.flatMap(x=>x.covers))
 const covered=unique(picks)
 if(Math.abs(result.ObjectiveValue-covered.size)>1e-5||!Number.isFinite(result.ObjectiveValue))throw Error('Solver objective did not match independently counted shade')
 // Remove redundant picks without changing coverage or claiming the cheapest optimum.
 for(let i=picks.length-1;i>=0;i--)if(unique(picks.filter((_,j)=>i!==j)).size===covered.size)picks.splice(i,1)
 let cost=0,water=0
 for(const [i,o] of picks.entries()){
  cost+=o.profile.cost;water+=o.profile.water
  if(picks.slice(0,i).some(q=>!fitsPair(o,q)))throw Error('Solver plan failed separation check')
 }
 if(cost>limits.budget||water>limits.water)throw Error('Solver plan exceeded constraints')
 return {state:'optimal',plan:{picks,covered:[...covered],area:covered.size*cell*cell,cost,water}}
}
