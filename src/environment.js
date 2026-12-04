import cases from '../eco/cases.json'
import {buildStudy, makeOptions, plan, profiles, sunAt} from './model.js'

const $=id=>document.getElementById(id)
const labels={existing:'Existing district',uniform:'Uniform layout',shade:'Shade-led layout',heat:'Heat-prioritized layout'}
const fmt=n=>n.toLocaleString('en-AU')
const dt=new Intl.DateTimeFormat('en-AU',{dateStyle:'medium',timeStyle:'short',timeZone:'Australia/Melbourne'})
const key=p=>p.join(',')
async function api(path, body, signal) {
 const url=new URL('api/'+path,new URL(import.meta.env.BASE_URL,location.href))
 const r=await fetch(url,{cache:'no-store',signal,...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
 if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Start the environmental review server to run SOLWEIG and load station data.')
 const data=await r.json()
 if(!r.ok)throw Error(data.error||'Environmental service unavailable.')
 return data
}

export function environmentalControls(onScene) {
 let dataset=null, result=null, selected=false, pending=null, liveTimer
 const heatForm=$('heat-form'), inputs=['heat-weather','heat-budget','heat-water','heat-profile']
 const setStatus=s=>$('heat-status').textContent=s
 const loadCase=()=>{
  const c=cases[$('heat-weather').value]
  $('heat-forcing').textContent=`${c.air}°C air · ${c.rh}% RH · ${c.wind} m/s · ${c.solar} W/m². Preset, not current weather.`
 }
 loadCase()
 function clear(){
  selected=false
  $('heat-clear').textContent='Show heat overlay'
  onScene(false)
 }
 function draw(){
  const active=result?.model.result[$('heat-view').value]
  if(!active)return
  selected=true
  $('heat-clear').textContent='Hide heat overlay'
  onScene(true)
  const base=result.model.result.existing, count=active.picks.length
  const stats=[
   [active.mean.toFixed(1)+'°C','Mean UTCI'],
   [fmt(active.above)+' m²','At or above 32°C'],
   [fmt(active.severe)+' m²','At or above 38°C'],
   [String(count),count===1?'Proposed tree':'Proposed trees'],
   ['AUD '+fmt(active.cost),'Planting used'],
   [fmt(active.water)+' L/wk','Irrigation used']
  ]
  $('heat-metrics').replaceChildren(...stats.map(([value,name])=>{
   const div=document.createElement('div'), b=document.createElement('b'), s=document.createElement('small')
   b.textContent=value;s.textContent=name;div.append(b,s);return div
  }))
  const gap=base.above-active.above, mean=base.mean-active.mean
  const change=gap===0?'Strong-heat area unchanged.':`${fmt(Math.abs(gap))} m² ${gap>0?'less':'more'} above 32°C.`
  $('heat-gap').textContent=`${change} Mean UTCI ${Math.abs(mean).toFixed(2)}°C ${mean>0?'lower':mean<0?'higher':'difference'} vs existing. ${fmt(active.above)} m² still at or above 32°C. More trees needed cannot be inferred.`
 }
 const drop=()=>{
  pending?.abort();pending=null
  result=null;$('heat-result').hidden=true;clear();$('heat-run').disabled=!dataset
 }
 for(const id of inputs)$(id).addEventListener('input',()=>{
  loadCase();drop();setStatus('Inputs changed. Compare heat plans to recalculate the map.')
 })
 $('heat-view').addEventListener('change',draw)
 $('heat-clear').addEventListener('click',()=>selected?clear():draw())
 heatForm.addEventListener('submit',async event=>{
  event.preventDefault();if(!dataset||pending)return
  drop()
  const controller=new AbortController();pending=controller
  const timer=setTimeout(()=>controller.abort('timeout'),45000)
  const signal=controller.signal
  $('heat-run').disabled=true
  setStatus('Running the SOLWEIG pedestrian heat model…')
  try {
   const [caseId, budget, water, profile]=inputs.map(id=>$(id).value)
   const spec=cases[caseId], caps={budget:+budget,water:+water}
   const sun=sunAt(dataset.origin,spec.date,spec.hour), study=buildStudy(dataset,sun)
   const all=makeOptions(study,sun).filter(o=>profile==='mixed'||o.k===+profile)
   const base={case:caseId,...caps}
   let model=await api('thermal',{...base,proposals:{}},signal)
   if(all.some(o=>o.profile.cost<=caps.budget&&o.profile.water<=caps.water)){
    const observations=new Map(model.points.map((p,i)=>[key(p),model.result.existing.grid[i]]))
    const weights=study.points.map(p=>{const v=observations.get(key(p));return v==null?0:v>=38?4:v>=32?2:0.25})
    const pick=p=>p.picks.map(o=>[...o.p,o.k])
    const proposals={
     uniform:pick(plan(all,{...caps,mode:'baseline',uniformProfile:profile==='mixed'?1:+profile})),
     shade:pick(plan(all,caps)),
     heat:pick(plan(all,{...caps,weights}))
    }
    model=await api('thermal',{...base,proposals},signal)
   }
   if(pending!==controller||signal.aborted)return
   result={model,study,sun,opts:all}
   $('heat-view').replaceChildren(...Object.keys(model.result).sort((a,b)=>Object.keys(labels).indexOf(a)-Object.keys(labels).indexOf(b)).map(name=>{
    const o=document.createElement('option');o.value=name;o.textContent=labels[name]+(model.best===name?' · recommended':'');return o
   }))
   $('heat-view').value=model.best
   $('heat-result').hidden=false
   setStatus(model.best==='existing'?(Object.keys(model.result).length===1
    ?'Zero trees fit these limits. Heat stress is unchanged.'
    :'No tested layout outranks the existing district under this metric.')
    :`${model.engine} · best of the tested layouts, not a proven optimum.`)
   draw()
  }catch(error){
   if(pending===controller)setStatus(signal.aborted?'Thermal calculation timed out. Try again.':error.message)
  }finally{
   clearTimeout(timer)
   if(pending===controller){pending=null;$('heat-run').disabled=false}
  }
 })
 function refreshFeeds() {
  clearTimeout(liveTimer)
  if(!$('env-weather').open)return
  const paint=(state, air, weather)=>{
   const tag=$('env-feed-tag')
   tag.dataset.state=state
   tag.textContent={recent:'RECENT SENSOR',stale:'PM₂.₅ STALE',unavailable:'NO CURRENT AIR DATA'}[state]
   $('env-air').textContent=air?.at?`${air.pm25} · ${air.state==='recent'?'recent':'archived'} reading`:'No sensor value'
   let sensorOffset=''
   if(air?.coordinates&&dataset){
    const [lon,lat]=dataset.origin
    const [x,y]=air.coordinates
    sensorOffset=' · ≈'+(Math.hypot((x-lon)*111.32*Math.cos(lat*Math.PI/180),(y-lat)*111)).toFixed(1)+' km away'
   }
   $('env-air-meta').textContent=air?.at?`${air.name}${sensorOffset} · ${dt.format(new Date(air.at))}. Municipal PM₂.₅ field; averaging interval not confirmed.`:'City of Melbourne municipal sensor feed'
   $('env-bom').textContent=weather?.at?`${weather.temp}°C · ${weather.rh}% RH · ${weather.wind} km/h`:'Weather feed unavailable'
   $('env-bom-meta').textContent=weather?.at?`Bureau of Meteorology · © Commonwealth of Australia · ${weather.name} · ${dt.format(new Date(weather.at))}${weather.state==='recent'?'':' · stale'}`:'External source: Melbourne (Olympic Park)'
   $('env-alert').textContent=state==='recent'?'Indicative sensor. Consult AirWatch for official categories and alerts.'
     :'Current air quality in Carlton is unverified. Follow official AirWatch; no alert inferred from missing or old data.'
  }
  api('environment',null,AbortSignal.timeout(20000)).then(d=>paint(d.air.state,d.air,d.weather)).catch(()=>paint('unavailable'))
    .finally(()=>{liveTimer=setTimeout(refreshFeeds,5*60*1000)})
 }
 $('env-weather').addEventListener('toggle',refreshFeeds)
 return {
  init(snapshot){dataset=snapshot;$('heat-run').disabled=false;setStatus('Compare the existing park with planting layouts under the chosen limits.')},
  clear,
  scene(){
   if(!selected||!result)return null
   const id=$('heat-view').value, r=result.model.result[id]
   const picks=r.picks.map(([x,z,k])=> result.opts.find(o=>o.k===k&&o.p[0]===x&&o.p[1]===z) ??
    ({p:[x,z],profile:profiles[k],covers:[]}))
   return {study:result.study,sun:result.sun,plan:{...r,picks,area:0,covered:new Set()},
    thermal:{points:result.model.points,grid:r.grid},name:labels[id]}
  }
 }
}
