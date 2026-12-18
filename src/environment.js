import {exclusiveShade,geometricSensitivity,inventoryMatches,inventorySource,renderSiteData,siteFeature} from './planting-diagnostics.js'
import {compoundControls} from './compound-controls.js'
import cases from '../eco/cases.json'
import {airEvidence,airSensor,climateEvidence,decisionPolicy,describeAdultHeight,inventoryEvidence,planReadiness,precinct,speciesSchedule} from './planting-brief.js'
import {meanChange,plantingReport} from './report-data.js'
import {followPlanJob} from './plan-jobs.js'
import {buildStudy, fixedLayoutStress, makeOptions, plan, profiles, sunAt} from './model.js'

const $=id=>document.getElementById(id)
const labels={existing:'Existing district',uniform:'Uniform layout',shade:'Shade-led layout',heat:'Heat-prioritized layout',learned:'Learned shortlist',efficient:'Lower-water candidate',search:'Geometry shortlist',canopy:'Canopy candidate'}
const fmt=n=>n.toLocaleString('en-AU')
const dt=new Intl.DateTimeFormat('en-AU',{dateStyle:'medium',timeStyle:'short',timeZone:'Australia/Melbourne'})
const key=p=>p.join(',')
const signed=n=>Math.abs(n)<.005?'0.00':(n>0?'+':'')+n.toFixed(2)
function delay(ms,signal){
 return new Promise((resolve,reject)=>{
  signal?.throwIfAborted()
  const cancel=()=>{clearTimeout(clock);reject(signal.reason)}
  const clock=setTimeout(()=>{signal?.removeEventListener('abort',cancel);resolve()},ms)
  signal?.addEventListener('abort',cancel,{once:true})
 })
}
async function requestJson(path,body,signal){
 const url=new URL('api/'+path,new URL(import.meta.env.BASE_URL,location.href))
 const r=await fetch(url,{cache:'no-store',signal,...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
 const fail=message=>Object.assign(new Error(message),{status:r.status})
 if(!r.headers.get('content-type')?.includes('application/json'))throw fail(r.status>=500?'The review service is starting or temporarily unavailable. Try again shortly.':'Thermal analysis requires the environmental review service.')
 const data=await r.json()
 if(!r.ok)throw fail(data.error||'Environmental service unavailable.')
 return {status:r.status,data}
}
async function api(path,body,signal,onJob,onRetry){
 const {status,data}=await requestJson(path,body,signal)
 if(status!==202)return data
 onJob?.()
 return followPlanJob(data?.jobId,{request:requestJson,wait:delay,signal,onRetry})
}

export function environmentalControls(onScene,canPresent,onLocate) {
 let dataset=null, result=null, selected=false, pending=null, liveTimer, observing=false, feedRequest=null
 let plantingVisible=false, briefRequest
 const heatForm=$('heat-form'), inputs=['heat-budget','heat-water','heat-profile','heat-focus','heat-stock']
 const goal=()=>$('heat-focus').value
 const policy=()=>decisionPolicy(goal(),$('heat-profile').value,$('heat-stock').value)
 function configure(){
  $('planting-inputs').hidden=['air','humidity'].includes(goal())
  $('compound-weather').hidden=Boolean(policy().blocked)
  $('heat-profile').disabled=goal()==='drought'
  $('heat-profile').hidden=goal()==='drought'
  $('heat-profile-label').hidden=goal()==='drought'
  $('heat-run').disabled=!dataset||Boolean(pending)||Boolean(policy().blocked)
 }
 function paintEvidence(){
  briefRequest?.abort();briefRequest=null
  const badge=$('brief-evidence-badge'), value=$('brief-evidence-value')
  const note=$('brief-evidence-note'), link=$('brief-evidence-source')
  const g=goal(), d=climateEvidence
  $('brief-evidence-epa').hidden=g!=='air'
  $('brief-evidence-summer').hidden=true
  if(g==='air'){
   badge.textContent='Sensor check'
   value.textContent='Checking the municipal PM₂.₅ sensor…'
   note.textContent='The feed does not establish local severity: its PM₂.₅ unit and averaging period are unspecified. AirWatch carries official readings and alerts.'
   link.href=airSensor;link.textContent='City of Melbourne sensor'
   if(!plantingVisible)return
   const controller=new AbortController();briefRequest=controller
   api('environment',null,AbortSignal.any([controller.signal,AbortSignal.timeout(18000)]))
    .then(({air})=>{
     if(briefRequest!==controller)return
     const observation=airEvidence(air)
     badge.textContent=observation.status
     value.textContent=observation.at?`PM₂.₅ ${observation.value} · ${dt.format(new Date(observation.at))} (Melbourne)`:'No verified municipal reading returned.'
    }).catch(()=>{
     if(briefRequest!==controller)return
     badge.textContent='Feed unavailable';value.textContent='No verified municipal reading returned.'
    }).finally(()=>{if(briefRequest===controller)briefRequest=null})
   return
  }
  if(g==='humidity'){
   badge.textContent='No site measurements'
   value.textContent='Air humidity is not the same as waterlogged soil.'
   note.textContent='The weather presets contain relative humidity, but we do not model how planting changes it. Inspect soil and drainage before choosing plants for wet ground.'
   link.removeAttribute('href');link.textContent=''
   return
  }
  if(g==='canopy'){
   badge.textContent='Municipal plan'
   value.textContent='Carlton Urban Forest Precinct Plan 2025–2035'
   note.textContent='The city’s priorities guide planning; this tool does not verify site approval or model tree growth.'
   link.href=precinct;link.textContent='Carlton precinct plan'
   return
  }
  badge.textContent='Station record'
  if(g==='heat'){
   value.textContent=`${d.heat.peak}°C peak · ${d.heat.value}°C mean daily high (ref. ${d.heat.normal}°C)`
   note.textContent=`${d.heat.period}, ${d.station}. Measured at the station, not on these streets. Simulation uses separate heat presets.`
   link.href=d.heat.source
  }else{
   value.textContent=`${d.rain.value} mm rain · ${d.rain.normal} mm November reference`
   note.textContent=`${d.period}, ${d.station}. `+(g==='drought'?
    `January 2026 had ${d.rain.summer} mm (ref. ${d.rain.summerNormal} mm). These records cannot establish drought or site moisture. This run compares compact crowns with lower assumed irrigation; it does not establish drought tolerance.`:
    'Rain is not usable irrigation. Enter the water you can actually supply during establishment.')
   link.href=d.source
  }
  link.textContent=g==='heat'?'Bureau of Meteorology · monthly summary':'Bureau of Meteorology · archived station observations'
  $('brief-evidence-summer').hidden=g!=='drought'

 }
 const scheduleFor=picks=>speciesSchedule(picks,dataset.origin,dataset.trees)
 function siteFeatures(picks){
  const marginal=exclusiveShade(result.study,result.sun,picks)
  return scheduleFor(picks).sites.map((site,i)=>siteFeature(site,dataset.origin,marginal[i]))
 }
 function inspectPlanting(id,locate=false){
  if(!result)return
  const picks=result.model.result[$('heat-view').value]?.picks??[]
  const site=siteFeatures(picks).find(x=>x.properties.site_id===id)
  if(!site)return
  if(!selected)draw()
  renderSiteData($('proposal-site-evidence'),site)
  if(locate)onLocate(picks[id-1].slice(0,2),true)
 }
 function drawSchedule(picks){
  $('proposal-site-evidence').hidden=true
  const {groups,sites}=scheduleFor(picks)
  $('planting-schedule').hidden=!sites.length
  $('species-totals').replaceChildren(...groups.map(group=>{
   const li=document.createElement('li'), name=document.createElement('strong'), latin=document.createElement('i')
   const hint=document.createElement('small'), link=document.createElement('a')
   name.textContent=`${group.count} × ${group.name}`;latin.textContent=group.scientific
   hint.textContent='Example for this crown size. '+group.trait+' ';link.href=group.source;link.textContent=group.credit
   const provenance=document.createElement('small'), ref=document.createElement('a')
   provenance.textContent=describeAdultHeight(group.austraits.rows)+' '
   ref.href=group.austraits.source;ref.textContent='AusTraits '+group.austraits.release
   provenance.append(ref)
   const presence=document.createElement('small')
   presence.textContent=group.snapshotCount===null?'Registry count unavailable.':
    `${group.snapshotCount} exact-name matches in the pilot inventory; no evidence for this planting spot.`
   hint.append(link);li.append(name,latin,hint,provenance,presence);return li
  }))
  $('planting-locations').replaceChildren(...sites.map(site=>{
   const li=document.createElement('li'), button=document.createElement('button')
   const name=document.createElement('strong'), note=document.createElement('small')
   button.type='button';name.textContent=`Site ${site.id} · ${site.name} example`
   note.textContent=`${site.lat.toFixed(6)}, ${site.lon.toFixed(6)} · ${site.stock}`
   button.append(name,note);button.addEventListener('click',()=>inspectPlanting(site.id,true))
   li.append(button);return li
  }))
 }

 const setStatus=s=>$('heat-status').textContent=s
 const loadCase=()=>{
  const c=cases[$('heat-weather').value]
  $('heat-forcing').textContent=`${c.air}°C air · ${c.rh}% RH · ${c.wind} m/s · ${c.solar} W/m². Preset, not current weather.`
 }
 loadCase()
 function clear(cancelClimate=false){
  climate.clear(cancelClimate)
  selected=false
  $('heat-clear').textContent='Show heat overlay'
  onScene(false)
 }
 function draw(show=true){
  const layout=$('heat-view').value, proposal=result?.model.result[layout]
  if(!proposal)return
  const switched=climate.clear()
  const weather=$('heat-weather').value, active={...proposal,...proposal.cases[weather]}
  selected=show!==false
  $('heat-clear').textContent=selected?'Hide heat overlay':'Show heat overlay'
  if(selected)onScene(true)
  else if(switched)onScene(false)
  const base=result.model.result.existing.cases[weather], count=active.picks.length
  drawSchedule(active.picks)
  const stress=fixedLayoutStress(result.study,result.sun,active.picks,result.model)
  $('planting-stress').hidden=!stress
  $('planting-stress-rows').replaceChildren(...(stress?[
   ['Base assumptions',stress.base],['20% smaller crown radius',stress.smallerCrown],
   ['20% higher cost',stress.higherCost],['20% higher water demand',stress.higherWater],
   ['All three changes',stress.combined]
  ].map(([scenario,x])=>Object.assign(document.createElement('li'),{textContent:
   `${scenario}: ${fmt(x.area)} m² new shade · AUD ${fmt(x.cost)} · ${fmt(x.water)} L/week · ${x.fits?'within caps':'over cap'}`
  })):[]))
  if(stress){
   const k=result.opts.some(o=>o.k===1)?1:result.opts[0]?.k
   const fixed=result.opts.filter(o=>o.k===k)
   const caps={budget:result.model.budget,water:result.model.water}
   const uniform=plan(fixed,{...caps,mode:'baseline',uniformProfile:k})
   const locationFirst=plan(fixed,caps)
   const compactAtSameSites=fixedLayoutStress(result.study,result.sun,active.picks.map(([x,z])=>[x,z,0]),caps)?.base
   $('placement-counterfactual').textContent=k===undefined?'':`Separate the effects: ${profiles[k].name} crowns only, uniform vs. shade-led placement: ${uniform.area} → ${locationFirst.area} m². Keeping the selected sites but using all compact crowns: ${stress.base.area} → ${compactAtSameSites.area} m²${compactAtSameSites.fits?'':' (over cap)'}. Geometry, not a biological species comparison.`
   const {base,replanned,changed}=geometricSensitivity(result.study,result.opts,caps)
   $('weather-replan-proof').textContent=`Re-plan for modeled shade after all three shocks: ${base.picks.length} → ${replanned.picks.length} trees; ${base.area} → ${replanned.area} m². ${changed?'The chosen sites or profiles change.':'The same sites and profiles remain.'} This is a separate geometric run, not a new heat recommendation.`
  }
  const stats=[
   [active.mean.toFixed(1)+'°C','Mean UTCI'],
   [fmt(active.above)+' m²','At or above 32°C'],
   [fmt(active.severe)+' m²','At or above 38°C'],
   [String(count),count===1?'Proposed tree':'Proposed trees'],
   ['AUD '+fmt(active.cost),'Planting used'],
   [fmt(active.water)+' L/wk','Irrigation used'],
   [fmt(active.canopy.added)+' m²','Net canopy at modeled size'],
   [fmt(active.canopy.historical)+' m²','Canopy in 2021 snapshot']
  ]
  $('heat-metrics').replaceChildren(...stats.map(([value,name])=>{
   const div=document.createElement('div'), b=document.createElement('b'), s=document.createElement('small')
   b.textContent=value;s.textContent=name;div.append(b,s);return div
  }))
  const gap=base.above-active.above, mean=meanChange(base.grid,active.grid)
  const change=gap===0?'Strong-heat area unchanged.':`${fmt(Math.abs(gap))} m² ${gap>0?'less':'more'} at or above 32°C.`
  const severe=base.severe-active.severe
  const severeLabel=severe===0?'Very-strong heat area unchanged.':`${fmt(Math.abs(severe))} m² ${severe>0?'less':'more'} at or above 38°C.`
  $('heat-gap').textContent=`${change} ${severeLabel} ${fmt(active.above)} m² still at or above 32°C. Mean change: ${signed(mean)}°C UTCI.`
  const check=planReadiness(active,result.model,result.opts)
  const readiness={
   'modeled-only':`Fits assumed unit costs and water rates. Remaining: AUD ${fmt(check.cashLeft)} and ${fmt(check.waterLeft)} L/week. Field checks and quotes still required.`,
   'over-limit':'This layout exceeds an input cap. Do not use or export it.',
   'no-candidates':'No eligible candidate sites for these inputs.',
   'no-affordable-option':'No candidate fits both the planting budget and the weekly water cap.',
   'no-layout-selected':'No trees in this displayed layout. A zero-tree result does not mean the problem was solved.'
  }
  $('heat-readiness').textContent=readiness[check.status]
  $('heat-export').disabled=!count||check.status==='over-limit'
  for(const b of $('heat-compare').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.layout===layout))
  $('heat-resources').replaceChildren(...[['AUD',active.cost,result.model.budget],['L/wk',active.water,result.model.water]].map(([unit,used,cap])=>{
   const label=document.createElement('div'), bar=document.createElement('progress')
   label.textContent=`${fmt(used)} / ${fmt(cap)} ${unit} used`;bar.max=Math.max(cap,1);bar.value=used;bar.setAttribute('aria-label',label.textContent)
   label.append(bar);return label
  }))
 }
 const drop=()=>{
  pending?.abort();pending=null
  result=null;$('heat-result').hidden=true;clear(true);configure()
 }
 for(const id of inputs)$(id).addEventListener('input',()=>{
  drop();if(id==='heat-focus')paintEvidence()
  if(id==='heat-focus'||id==='heat-stock')climate.invalidate()
  setStatus(policy().blocked||'Inputs changed. Compare planting plans to update the map.')
 })
 $('heat-view').addEventListener('change',draw)
 $('heat-layer').addEventListener('change',draw)
 $('heat-weather').addEventListener('input',()=>{loadCase();draw(selected)})
 $('heat-export').addEventListener('click',()=>{
  if(!result||!dataset)return
  const name=$('heat-view').value,r=result.model.result[name]
  if(!r?.picks.length||planReadiness(r,result.model,result.opts).status==='over-limit')return
  const features=siteFeatures(r.picks)
  const comparisons=Object.fromEntries(Object.entries(r.cases).map(([w,{above,severe,mean}])=>[w,{strong_area_m2:above,very_strong_area_m2:severe,mean_utci_c:mean,scenario:cases[w]}]))
  const record={type:'FeatureCollection',verdantiq:{layout:name,method:result.model.method,engine:result.model.engine,sample_cell_m2:result.model.cellArea,snapshot_retrieved:dataset.accessed,objective:result.goal, solver_objective:result.model.focus,
   cost_aud:r.cost,irrigation_l_week:r.water,planting_budget_aud:result.model.budget,irrigation_cap_l_week:result.model.water,
   passed_nonworsening_screen:r.nonworsening,canopy_m2:r.canopy,weather:comparisons,not_field_validated:true,
   fixed_layout_stress:{method:'geometric-shade-only',crown_radius_factor:0.8,cost_factor:1.2,water_factor:1.2,
    scenario_assumptions_not_estimates:true,results:fixedLayoutStress(result.study,result.sun,r.picks,result.model)}},features}
  const url=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/geo+json'}))
  const a=document.createElement('a');a.href=url;a.download='verdantiq-carlton-'+name+'.geojson';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 })
 $('heat-clear').addEventListener('click',()=>selected?clear():draw())
 heatForm.addEventListener('submit',async event=>{
  event.preventDefault();if(!dataset||pending||policy().blocked)return
  drop()
  const controller=new AbortController();pending=controller
  const timer=setTimeout(()=>controller.abort('timeout'),420000)
  const signal=controller.signal
  $('heat-run').disabled=true
  setStatus('Running the SOLWEIG pedestrian heat model…')
  try {
   const requestedGoal=goal(), {profile,focus}=policy()
   const spec=cases.hot, caps={budget:+$('heat-budget').value,water:+$('heat-water').value}
   const sun=sunAt(dataset.origin,spec.date,spec.hour),study=buildStudy(dataset,sun)
   const all=makeOptions(study,sun).filter(o=>profile==='mixed'||o.k===+profile)
   const pick=p=>p.picks.map(o=>[...o.p,o.k])
   let proposals={}
   if(all.some(o=>o.profile.cost<=caps.budget&&o.profile.water<=caps.water)){
    const base=await api('thermal',{case:'hot',...caps,proposals:{}},signal)
    const observations=new Map(base.points.map((p,i)=>[key(p),base.result.existing.grid[i]]))
    const weights=study.points.map(p=>{const v=observations.get(key(p));return v==null?0:v>=38?4:v>=32?2:0.25})
    proposals={uniform:pick(plan(all,{...caps,mode:'baseline',uniformProfile:profile==='mixed'?1:+profile})),
     shade:pick(plan(all,caps)),heat:pick(plan(all,{...caps,weights}))}
   }
   const model=await api('strategy',{...caps,profile,focus,proposals},signal,()=>{
    if(pending===controller)setStatus('The server is checking several layouts in both weather presets. This can take a few minutes on free hosting.')
   },()=>{
    if(pending===controller)setStatus('Connection interrupted. Reconnecting to the same calculation…')
   })
   if(pending!==controller||signal.aborted)return
   result={model,study,sun,opts:all,goal:requestedGoal}
   $('heat-view').replaceChildren(...Object.keys(model.result).sort((a,b)=>Object.keys(labels).indexOf(a)-Object.keys(labels).indexOf(b)).map(name=>{
    const o=document.createElement('option');o.value=name;o.textContent=labels[name]+(model.best===name?' · recommended':'');return o
   }))
   $('heat-compare').replaceChildren(...['existing',model.best,...['efficient','canopy','uniform','learned','search']].filter((id,i,a)=>a.indexOf(id)===i&&model.result[id]).slice(0,3).map(id=>{
    const b=document.createElement('button'),small=document.createElement('small'),name=document.createElement('strong')
    b.type='button';b.dataset.layout=id;name.textContent=labels[id]
    const r=model.result[id];small.textContent=r.picks.length?`${r.picks.length} trees · ${fmt(r.water)} L/wk`:'No new trees'
    b.append(name,small);b.addEventListener('click',()=>{$('heat-view').value=id;draw()});return b
   }))
   $('heat-view').value=model.best
   $('heat-result').hidden=false
   $('heat-recommend').textContent=labels[model.best]
   $('heat-why').textContent=model.why
   const modelType={neural:'Neural model',linear:'Regularized linear model',geometry:'Geometry', 'not-needed':'No screening necessary'}[model.method]
   const verified=model.validation?.testMetrics[model.method]
   $('heat-trace').textContent=`${modelType}${model.screened?' screened '+model.screened+' candidate layouts':''}. ${model.engine||'SOLWEIG'} evaluated ${Object.keys(model.result).length} layouts on ${fmt(model.points.length*(model.cellArea||4))} m² in both weather presets.${verified?' Held-out ordering agreement: '+Math.round(100*verified.pairOrder)+'% across '+model.validation.test+' unseen layouts, compared with the simulator, not field measurements.':''} No global optimum or field accuracy implied.`
   setStatus(model.best==='existing'?(Object.keys(model.result).length===1?model.why:'No tested layout provided combined relief without worsening a metric in either preset.'):
    'SOLWEIG compared the layouts in both weather presets; no field validation.')
   draw(canPresent())
  }catch(error){
   if(pending===controller)setStatus(signal.aborted?'The model took too long. Try again once the current run has finished.':error.message)
  }finally{
   clearTimeout(timer)
   if(pending===controller){pending=null;configure()}
  }
 })
 function refreshFeeds() {
  clearTimeout(liveTimer)
  if(!observing)return
  const request=new AbortController();feedRequest=request
  $('env-feed-tag').textContent='CHECKING SENSOR'
  const when=record=>dt.format(new Date(record.at))+' Melbourne time'
  const status=record=>(record.state==='stale'?' · stale':'')+(record.feedError?' · last refresh failed':'')
  const paint=(state, air, weather, regional)=>{
   const tag=$('env-feed-tag')
   tag.dataset.state=state
   const feedProblem=Boolean(air?.feedError)
   tag.dataset.feed=feedProblem?'unavailable':'connected'
   tag.textContent=(feedProblem&&state==='recent')?'PM₂.₅ FEED DEGRADED':{recent:'RECENT SENSOR',stale:'PM₂.₅ STALE',unavailable:'NO MUNICIPAL SENSOR DATA'}[state]
   $('env-air').textContent=air?.at?`${air.pm25} · ${air.feedError?'last verified':air.state==='recent'?'recent':'archived'} reading`:'No sensor value'
   let sensorOffset=''
   if(air?.coordinates&&dataset){
    const [lon,lat]=dataset.origin
    const [x,y]=air.coordinates
    sensorOffset=' · ≈'+(Math.hypot((x-lon)*111.32*Math.cos(lat*Math.PI/180),(y-lat)*111)).toFixed(1)+' km from Argyle Square'
   }
   $('env-air-meta').textContent=air?.at?`${air.name}${sensorOffset} · ${when(air)}. City of Melbourne (CC BY 4.0); source does not specify the PM₂.₅ unit or averaging period.${air.feedError?' Last refresh failed.':''}`:'City of Melbourne municipal sensor feed'
   $('env-bom').textContent=weather?.at?`${weather.temp}°C · ${weather.rh}% RH · ${weather.wind} km/h`:'Weather feed unavailable'
   const met=weather?.source==='met-no'
   $('env-weather-title').textContent=weather?.kind==='model'?(met?'Weather forecast · MET Norway':'Weather model · Open-Meteo'):regional?'Weather estimate':'Station weather'
   $('env-met-credit').hidden=!met
   $('env-bom-meta').textContent=weather?.at?(weather.kind==='model'
     ?`Carlton area · valid ${when(weather)}${status(weather)} · model estimate, not a sensor${met?' · wind converted to km/h':''}`
     :`Bureau of Meteorology · © Commonwealth of Australia · ${weather.name} · ${when(weather)}${status(weather)}`)
     :regional?'No verified weather estimate returned.':'External source: Melbourne (Olympic Park)'
   $('env-regional').hidden=!regional
   $('env-model-credit').hidden=!regional&&weather?.kind!=='model'
   $('env-cams').textContent=regional?.at?`PM₂.₅ ${fmt(regional.pm25)} · PM₁₀ ${fmt(regional.pm10)} μg/m³`:'Regional model unavailable'
   $('env-cams-meta').textContent=regional?.at
     ?`Global CAMS · ≈${regional.gridKm} km grid · ${when(regional)}${status(regional)}. Modeled concentrations, not local readings or an official alert.`
     :'No verified regional estimate returned.'
   $('env-alert').textContent=feedProblem?'The latest refresh failed. Any displayed air value is the last available from the station. Consult AirWatch for current official information.':state==='recent'?'Indicative sensor. Consult AirWatch for official categories and alerts.'
     :'Current air quality in Carlton is unverified. Follow official AirWatch; no alert inferred from missing or old data.'
  }
  api('environment',null,AbortSignal.any([request.signal,AbortSignal.timeout(20000)]))
   .then(d=>{
    if(feedRequest!==request)return
    paint(d.air.state,d.air,d.weather,d.regionalAir)
   })
   .catch(()=>{if(feedRequest===request)paint('unavailable',{feedError:true})})
   .finally(()=>{if(feedRequest===request){feedRequest=null;liveTimer=setTimeout(refreshFeeds,5*60*1000)}})
 }
 $('tree-register-find').addEventListener('input',()=>{
  if(!dataset)return
  const query=$('tree-register-find').value.trim(),matches=inventoryMatches(dataset.trees,query)
  $('tree-register-matches').textContent=query?`${matches.length} matching records${matches.length>12?' · first 12 shown':''}.`:''
  $('tree-register-records').replaceChildren(...matches.slice(0,12).map(record=>{
   const item=document.createElement('li'), name=document.createElement('strong'), text=document.createElement('p')
   const locate=document.createElement('button'), source=document.createElement('a')
   name.textContent=`#${record.id} · ${record.species??record.name}`
   text.textContent=`Trunk diameter: ${record.dbhCm===null?'not recorded':record.dbhCm+' cm'} · Current health: not in snapshot · Model: illustrative, not a scan.`
   locate.type='button';locate.textContent='Locate record';locate.addEventListener('click',()=>onLocate(record.p,true))
   source.href=inventorySource;source.textContent='Municipal inventory'
   item.append(name,text,locate,source);return item
  }))
 })
 const climate=compoundControls({getDataset:()=>dataset,api,onLocate,canPresent,redraw:()=>onScene(false),activate:()=>{
  selected=false
  $('heat-clear').textContent='Show heat overlay'
  onScene(true)
 }})
 return {
  observe(on){
   if(on===observing)return
   observing=on
   if(on)refreshFeeds()
   else {const previous=feedRequest;feedRequest=null;previous?.abort();clearTimeout(liveTimer)}
  },
  setPlantingVisible(on){
   if(plantingVisible===on)return
   plantingVisible=on
   if(on){configure();paintEvidence()}
   else{briefRequest?.abort();briefRequest=null}
  },
  init(snapshot){
   dataset=snapshot
   climate.ready()
   const registry=inventoryEvidence(snapshot.trees)
   $('tree-register-summary').textContent=`${fmt(registry.total)} records · ${fmt(registry.named)} named · ${fmt(registry.measuredDbh)} with trunk diameter · ${fmt(registry.healthUnknown)} without current condition data.`
   $('tree-register-species').replaceChildren(...registry.species.map(({name,count})=>
    Object.assign(document.createElement('li'),{textContent:`${name??'Unspecified'}: ${fmt(count)}`})))
   configure()
   setStatus(policy().blocked||'Compare the existing park with planting layouts under the chosen limits.')
  },

  clear,
  inspectSite(id){
   const isCompound=Boolean(climate.scene())
   if(isCompound)climate.inspect(id);else if(selected)inspectPlanting(id)
   const panel=$(isCompound?'compound-site-evidence':'proposal-site-evidence')
   if(!panel.hidden)panel.scrollIntoView({block:'nearest'})
  },
  reporting(){
   if(!selected||!result)return null
   const layout=$('heat-view').value
   return plantingReport({model:result.model,layout,name:labels[layout],weather:$('heat-weather').value,
    layer:$('heat-layer').value,cases,dataset,goal:result.goal,schedule:scheduleFor(result.model.result[layout].picks),picks:result.model.result[layout].picks.map(([x,z,k])=>({p:[x,z],profile:profiles[k]}))})
  },
  scene(){
   const custom=climate.scene()
   if(custom)return custom
   if(!selected||!result)return null
   const id=$('heat-view').value, r=result.model.result[id], w=$('heat-weather').value, kind=$('heat-layer').value
   const weather=r.cases[w], base=result.model.result.existing.cases[w]
   const grid=kind==='delta'?weather.grid.map((v,i)=>v-base.grid[i]):weather.grid
   const picks=scheduleFor(r.picks).sites.map(({p:[x,z],profile:k,scientific,id:siteId})=>({
    ...(result.opts.find(o=>o.k===k&&o.p[0]===x&&o.p[1]===z)??{p:[x,z],profile:profiles[k],covers:[]}),
    species:scientific,siteId
   }))
   return {study:result.study,sun:result.sun,plan:{...r,...weather,picks,area:0,covered:new Set()},
    thermal:{points:result.model.points,grid,kind},name:labels[id]}
  }
 }
}
