import weather from '../eco/cases.json' with {type:'json'}
import {buildStudy,makeOptions,plan,profiles,sunAt} from './model.js'
import {speciesSchedule} from './planting-brief.js'

const $=id=>document.getElementById(id)
const controls=[['air','air','°C'],['rh','rh','%'],['wind','wind',' m/s'],['loss','irrigationLoss','%']]
const names={existing:'No new trees',compact:'Compact crowns',medium:'Medium crowns',mixed:'Mixed crowns'}
const fmt=value=>value.toLocaleString('en-AU')

export function compoundControls({getDataset,api,activate,redraw}){
 let output=null, study=null, sun=null, shown=false, pending=null
 const settings=()=>Object.fromEntries(controls.map(([id,key])=>[key,Number($('compound-'+id).value)]))
 const values=()=>({budget:$('heat-budget').valueAsNumber,water:$('heat-water').valueAsNumber})
 const status=text=>$('compound-status').textContent=text
 const readout=()=>{
  const w=settings(), water=values().water
  for(const [id,key,unit] of controls)$('compound-'+id+'-value').textContent=w[key]+unit
  const vpd=.6108*Math.exp(17.27*w.air/(w.air+237.3))*(1-w.rh/100)
  const remaining=Number.isInteger(water)&&water>=0?`${fmt(Math.floor(water*(100-w.irrigationLoss)/100))} L/week available`:'Set a valid baseline water cap'
  $('compound-readout').textContent=`${remaining} · air drying demand (VPD): ${vpd.toFixed(2)} kPa.`
 }
 function clear(){
  if(pending){
   pending.abort();pending=null
   $('compound-run').disabled=false
   status('Simulation closed. Run it again to show results.')
  }
  const was=shown
  shown=false
  return was
 }
 function change(){
  pending?.abort();pending=null
  if(clear())redraw()
  output=null
  $('compound-run').disabled=false
  $('compound-result').hidden=true
  readout()
  status('Scenario changed. Simulate to redraw the map.')
 }
 function draw(){
  if(!output)return
  const chosen=$('compound-layout').value, layout=output.result[chosen]
  if(!layout)return
  const b=output.result.existing
  const remaining=output.waterAvailable-layout.water
  $('compound-benefit').textContent=`Same weather, before → after: ${b.mean.toFixed(1)} → ${layout.mean.toFixed(1)}°C UTCI mean · ${fmt(b.above)} → ${fmt(layout.above)} m² at or above 32°C UTCI. ${fmt(layout.water)} L/week used · ${fmt(remaining)} L/week left · AUD ${fmt(layout.cost)}.`
  const schedule=speciesSchedule(layout.picks,getDataset().origin,getDataset().trees)
  $('compound-species').replaceChildren(...schedule.groups.map(g=>
   Object.assign(document.createElement('li'),{textContent:`${g.count} × ${g.name} · candidate example, not field approved`})))
  shown=true
  activate()
 }
 for(const [id] of controls)$('compound-'+id).addEventListener('input',change)
 for(const id of ['heat-budget','heat-water'])$(id).addEventListener('input',change)
 $('compound-hot').addEventListener('click',()=>{
  for(const [id,key] of controls)$('compound-'+id).value={air:41,rh:14,wind:11,irrigationLoss:60}[key]
  change()
 })
 $('compound-layout').addEventListener('change',draw)
 $('compound-run').addEventListener('click',async()=>{
  const dataset=getDataset(), caps=values()
  if(!dataset||pending)return
  if(!Number.isInteger(caps.budget)||caps.budget<0||caps.budget>30000||!Number.isInteger(caps.water)||caps.water<0||caps.water>3500){
   status('Enter a whole-dollar budget and a whole-number weekly water cap.');return
  }
  const w=settings(), effective=Math.floor(caps.water*(100-w.irrigationLoss)/100)
  const controller=new AbortController();pending=controller
  $('compound-run').disabled=true
  status('Calculating the same weather with and without the proposed trees…')
  try {
   const s=sunAt(dataset.origin,weather.hot.date,weather.hot.hour)
   const domain=buildStudy(dataset,s)
   const all=makeOptions(domain,s)
   const compact=all.filter(o=>o.k===0),medium=all.filter(o=>o.k===1)
   const pick=opts=>plan(opts,{budget:caps.budget,water:effective}).picks.map(o=>[...o.p,o.k])
   const proposals={mixed:pick(all),compact:pick(compact),medium:pick(medium)}
   const out=await api('compound-weather',{settings:w,...caps,proposals},AbortSignal.any([controller.signal,AbortSignal.timeout(120000)]))
   if(pending!==controller)return
   output=out;study=domain;sun=s
   $('compound-layout').replaceChildren(...Object.keys(out.result).map(id=>Object.assign(document.createElement('option'),
    {value:id,textContent:names[id]+(id===out.best?' · preferred among tested':'' )})))
   $('compound-layout').value=out.best;$('compound-result').hidden=false
   status(out.best!=='existing'?`${out.engine} · ${names[out.best]} performed best among these tested layouts.`:
    Object.keys(out.result).length===1?'No tested layout adds trees under the remaining water and budget.':
    'None of the tested planting layouts improved heat without worsening a heat metric.')
   draw()
  }catch(error){
   if(pending===controller)status(error.message||'This simulation did not finish. No new map shown.')
  }finally{
   if(pending===controller){pending=null;$('compound-run').disabled=false}
  }
 })
 readout()
 return {clear,
  scene(){
   if(!shown||!output)return null
   const layout=output.result[$('compound-layout').value]
   if(!layout)return null
   const d=getDataset(), schedule=speciesSchedule(layout.picks,d.origin,d.trees)
   const picks=schedule.sites.map(site=>({p:site.p,profile:profiles[site.profile],species:site.scientific,siteId:site.id,covers:[]}))
   return {compound:true,study,sun,name:'Compound weather: '+names[$('compound-layout').value],
    plan:{...layout,picks,covered:new Set(),area:0},thermal:{kind:'absolute',points:output.points,grid:layout.grid}}
  }
 }
}
