import './style.css'
import {createScene} from './scene.js'
import {buildStudy, makeOptions, plan, sunAt} from './model.js'

const $=id=>document.getElementById(id), empty={picks:[],covered:new Set(),area:0,cost:0,water:0}
const cash=new Intl.NumberFormat('en-AU',{style:'currency',currency:'AUD',maximumFractionDigits:0})
const fmt=n=>n.toLocaleString('en-AU')
let mode='optimized', current, dataset, scene
const localInputs=()=>({date:$('date').value,hour:+$('hour').value,budget:+$('budget').value,water:+$('water').value})
function labels(){
 const {hour,budget,water}=localInputs()
 $('otime').value=String(Math.floor(hour)).padStart(2,'0')+':'+String(Math.round((hour%1)*60)).padStart(2,'0')
 $('obudget').value=cash.format(budget);$('owater').value=fmt(water)+' L/wk'
}
function display(){
 const {study,plans,sun}=current,p=plans[mode]
 $('area').textContent=study.noSun?'–':fmt(p.area)+' m²';$('count').textContent=p.picks.length
 $('cost').textContent=cash.format(p.cost);$('demand').textContent=fmt(p.water)+' L'
 $('summary').textContent=study.noSun?'Sun below the horizon. Choose a daylight hour.':`Modeled shade at ${current.clock} AEST · baseline ${fmt(plans.baseline.area)} m² · greedy ${fmt(plans.optimized.area)} m² · not a cooling prediction.`+(current.dirty?' Run again to apply edited inputs.':'')
 $('export').disabled=study.noSun||!!current.dirty
 scene?.update(study,p,sun)
}
function run(){
 labels()
 const params=localInputs();if(!params.date||!$('date').validity.valid){$('summary').textContent='Choose a valid date to run the study.';return}
 const sun=sunAt(dataset.origin,params.date,params.hour), study=buildStudy(dataset,sun), opts=makeOptions(study,sun)
 current={study,sun,params,clock:$('otime').value,plans:{existing:empty,baseline:plan(opts,{...params,mode:'baseline'}),optimized:plan(opts,params)}}
 display()
}
;['date','hour','budget','water'].forEach(id=>$(id).addEventListener('input',()=>{labels();if(current){current.dirty=true;$('export').disabled=true;$('summary').textContent='Inputs changed. Generate the plan again to apply them.'}}))
$('run').addEventListener('click',run)
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{
 mode=b.dataset.mode;document.querySelectorAll('[data-mode]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));if(current)display()
}))
;['orbit','top','park'].forEach(id=>$(id).addEventListener('click',()=>{scene?.view(id);['orbit','top','park'].forEach(other=>$(other).setAttribute('aria-pressed',String(id===other))) }))
$('evidence').addEventListener('click',()=>$('info').showModal())
$('export').addEventListener('click',()=>{
 if(!current||current.dirty||current.study.noSun)return
 const {sun,params,plans}=current, p=plans[mode], [lon,lat]=dataset.origin
 const fromLocal=([x,z])=>[lon+x/(111320*Math.cos(lat*Math.PI/180)),lat-z/111000]
 const features=p.picks.map(t=>({type:'Feature',geometry:{type:'Point',coordinates:fromLocal(t.p)},properties:{profile:t.profile.name,cost_aud:t.profile.cost,water_l_week:t.profile.water,scenario_assumption:true}}))
 const blob=new Blob([JSON.stringify({type:'FeatureCollection',scenario:{mode,params,simulation_utc:sun.time,new_shade_m2:p.area,estimated_cost_aud:p.cost,assumed_water_l_week:p.water,dataset_snapshot:dataset.accessed},features},null,2)],{type:'application/geo+json'})
 const a=document.createElement('a');a.download='verdantiq-'+mode+'.geojson';a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
})
async function load(){
 labels()
 try{
  const response=await fetch(import.meta.env.BASE_URL+'data/carlton.json');if(!response.ok)throw Error('Snapshot HTTP '+response.status)
  dataset=await response.json()
  for(const [k,s] of Object.entries(dataset.sources)){
   const item=document.createElement('li'), a=document.createElement('a');a.href=s.url;a.textContent=s.name;a.target='_blank';a.rel='noopener noreferrer'
   item.append(a,` · ${fmt(s.sourceRows)} records · City of Melbourne, ${s.license} · ${dataset.accessed} snapshot`);$('sources').append(item)
  }
  try{scene=createScene($('scene'),dataset);$('loader').hidden=true}
  catch(error){console.warn(error);$('loader').textContent='3D needs WebGL 2. Planning and export are still available.'}
  $('run').disabled=false;run()
 }catch(error){console.error(error);$('loader').textContent='Could not load the local city snapshot. Reload to retry.'}
}
load()
