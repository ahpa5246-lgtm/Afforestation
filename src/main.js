import './style.css'
import './atlas-paper.css'
import './decision-hub.css'
import {routeForHub} from './hub-policy.js'
import {prepareHub} from './decision-hub-ui.js'
import {installRangeControls} from './range-controls.js'
installRangeControls(document)
import {setupReport} from './report.js'
import {heatKey,shadeReport} from './report-data.js'
import {studioControls} from './studio.js'
import {heatSketch} from './heat-sketch.js'
import {environmentalControls} from './environment.js'
import {assertSnapshot} from './snapshot.js'
import {buildStudy, makeOptions, compareShadePlans, pedestrianComparison, cell, sunAt} from './model.js'
import roadSurfaces from '../data/carlton-road-surfaces.json'

const $=id=>document.getElementById(id), empty={picks:[],covered:new Set(),area:0,cost:0,water:0}
const cash=new Intl.NumberFormat('en-AU',{style:'currency',currency:'AUD',currencyDisplay:'code',maximumFractionDigits:0})
const fmt=n=>n.toLocaleString('en-AU')
const signedDelta=n=>Math.abs(n)<.005?'0.00':(n>0?'+':'')+n.toFixed(2)
const hub=prepareHub(document.getElementById('decision-hub'))
const names={existing:'Existing district',baseline:'Uniform placement',optimized:'Shade-aware plan',exact:'Verified solver plan'}
const icons=import.meta.glob('./vendor/*.svg',{eager:true,query:'?raw',import:'default'})
for(const slot of document.querySelectorAll('[data-icon]')){
 const raw=icons['./vendor/'+slot.dataset.icon+'.svg']
 if(raw?.includes('<svg')){slot.innerHTML=raw.slice(raw.indexOf('<svg'));slot.setAttribute('aria-hidden','true')}
}
let page,current,dataset,scene,sceneTask,photo,photoTask,visualMode='architecture',photoStatus='waiting',cameraMode='orbit'
let cityTask,cityData,cityError=false,sceneError=false
const photoLayers={shade:false,wireframe:false,pins:true,crowns:false}
function tourButton(on){
 $('camera-tour').setAttribute('aria-pressed',String(on))
 $('camera-tour').textContent=on?'Stop flythrough':'Flythrough'
}
$('camera-tour').addEventListener('click',()=>{
 if($('camera-tour').getAttribute('aria-pressed')==='true'){photo?.stopTour();tourButton(false)}
 else tourButton(Boolean(photo?.playTour()))
})
$('photo-scene').addEventListener('tourend',()=>tourButton(false))
$('photo-scene').addEventListener('tourview',({detail})=>{
 cameraMode=detail
 for(const id of ['orbit','top','park','street','lygon','skyline'])$(id).setAttribute('aria-pressed',String(id===detail))
})
function setAtlasGrade(value){
 $('cinema-grade').value=value;$('atlas-palette').value=value;photo?.setGrade(value)
}
$('cinema-grade').addEventListener('change',()=>setAtlasGrade($('cinema-grade').value))
$('atlas-palette').addEventListener('change',()=>setAtlasGrade($('atlas-palette').value))
const atlasFlags={roads:true,canopy:true,trees:false,labels:true}
for(const b of document.querySelectorAll('[data-atlas-layer]')){
 b.addEventListener('click',()=>{const k=b.dataset.atlasLayer;atlasFlags[k]=!atlasFlags[k];b.setAttribute('aria-pressed',String(atlasFlags[k]));photo?.setAtlasLayer(k,atlasFlags[k])})
}
$('atlas-collapse').addEventListener('click',()=>{const content=$('atlas-tool-content'),open=content.hidden;content.hidden=!open;$('atlas-collapse').setAttribute('aria-expanded',String(open));$('atlas-collapse').textContent=open?'−':'+'})
$('photo-scene').addEventListener('atlaspick',e=>{$('atlas-coordinates').textContent=e.detail})
$('photo-scene').addEventListener('atlasbearing',e=>{$('atlas-bearing').textContent=e.detail})
$('photo-quality').value=matchMedia('(max-width: 700px)').matches?'balanced':'detail'
$('photo-quality').addEventListener('change',()=>photo?.setQuality($('photo-quality').value))
const localInputs=()=>({date:$('date').value,hour:+$('hour').value,budget:+$('budget').value,water:+$('water').value})
let workTool='start', lastAnalysis='start', focusReturn=null, pendingTool=null
let renderQueued=false, serviceState=null, serviceRequest=null
const analysisTools=new Set(['start','planting','loss','shade','sketch'])
const titles={start:'Analyze Carlton',planting:'Planting plan',loss:'Tree loss',shade:'Compare shade',sketch:'Try your layout',
 observe:'Observed conditions',photo:'Photomesh settings'}
function requestRender(){
 if(renderQueued)return
 renderQueued=true;queueMicrotask(()=>{renderQueued=false;renderScene()})
}
function presenting(tool){return page==='twin'&&workTool===tool&&!$('decision-inspector').hidden}
function serviceNote(){
 const relevant=['planting','loss','observe','sketch'].includes(workTool)
 $('task-service').hidden=!relevant||serviceState!=='static'
 $('task-connection').hidden=!relevant||!['checking','unavailable'].includes(serviceState)
 $('task-connection-state').textContent=serviceState==='checking'?'Connecting to the analysis service…':'The analysis service did not respond. Wait a moment, then retry.'
 $('task-retry').hidden=serviceState==='checking'
}
async function checkService(){
 if(serviceRequest||serviceState==='online')return
 serviceState='checking';serviceNote()
 serviceRequest=(async()=>{
  try{
   const url=new URL('api/capabilities',new URL(import.meta.env.BASE_URL,location.href))
   const res=await fetch(url,{signal:AbortSignal.timeout(4500),cache:'no-store'})
   if(res.status===404||(res.ok&&!res.headers.get('content-type')?.includes('application/json'))){
    serviceState='static'
   }else if(!res.ok){serviceState='unavailable'}
   else{serviceState=(await res.json()).solweig===true?'online':'unavailable'}
  }catch{serviceState='unavailable'}
  finally{serviceRequest=null;serviceNote()}
 })()
}
$('task-retry').addEventListener('click',()=>checkService())
function syncInspector(){
 const open=!$('decision-inspector').hidden
 $('inspector-toggle').setAttribute('aria-expanded',String(open&&analysisTools.has(workTool)))
 $('dock-observe').setAttribute('aria-expanded',String(open&&workTool==='observe'))
 $('dock-photo').setAttribute('aria-expanded',String(open&&workTool==='photo'))
 $('inspector-heading').textContent=titles[workTool]
 $('tool-picker').hidden=!analysisTools.has(workTool)
 $('task-start').hidden=workTool!=='start'
 for(const button of document.querySelectorAll('[data-task]'))button.setAttribute('aria-pressed',String(button.dataset.task===workTool))
 for(const panel of document.querySelectorAll('[data-task-panel]')){
  panel.hidden=panel.dataset.taskPanel!==workTool
 }
 env.observe(open&&workTool==='observe')
 env.setPlantingVisible(open&&workTool==='planting')
 if(open&&workTool==='sketch')sketch.open()
 serviceNote()
 if(open&&['planting','loss','observe','sketch'].includes(workTool))checkService()
}
function setInspector(open,restoreFocus=true){
 if(open)studio.close()
 $('decision-inspector').hidden=!open
 syncInspector()
 if(restoreFocus){
  const target=open?$('inspector-close'):focusReturn
  if(target?.getClientRects().length)target.focus()
  else $('inspector-toggle').focus()
 }
}
function openTool(tool,source,focus=true){
 if(!titles[tool])return
 workTool=tool
 if(analysisTools.has(tool))lastAnalysis=tool
 focusReturn=source?.getClientRects().length?source:$('inspector-toggle')
 $('decision-inspector').scrollTop=0
 setInspector(true,focus)
}
$('inspector-toggle').addEventListener('click',()=>{
 if(presenting(workTool)&&analysisTools.has(workTool))setInspector(false)
 else openTool(lastAnalysis,$('inspector-toggle'))
})
$('dock-observe').addEventListener('click',()=>{
 if(presenting('observe'))setInspector(false)
 else openTool('observe',$('dock-observe'))
})
$('dock-photo').addEventListener('click',()=>openTool('photo',document.querySelector('[data-dock-tab=layers]')))
for(const node of document.querySelectorAll('[data-task]'))node.addEventListener('click',()=>{
 workTool=node.dataset.task;lastAnalysis=workTool
 $('decision-inspector').scrollTop=0
 syncInspector();requestRender()
})
for(const node of document.querySelectorAll('[data-open-task]'))node.addEventListener('click',event=>{
 event.preventDefault()
 if(page==='twin')openTool(node.dataset.openTask,node)
 else {pendingTool=node.dataset.openTask;location.hash='twin'}
})
$('inspector-close').addEventListener('click',()=>setInspector(false))
document.addEventListener('keydown',e=>{
 if($('decision-report').open)return
 if(e.key==='Escape'&&page==='twin'){if(studio.escape())e.preventDefault();else if(!$('decision-inspector').hidden){e.preventDefault();setInspector(false)}}
})
let proofWorker,proofTimer,runDirty=false
function stopProof(){
 if(proofWorker)proofWorker.terminate()
 clearTimeout(proofTimer);proofWorker=null
}
function proofControls(){
 const ready=!runDirty&&Boolean(current?.plans.exact)
 for(const [id,select] of [['exact-map-option','twin-mode'],['exact-export-option','export-mode']]){
  $(id).disabled=!ready
  if(!ready&&$(select).value==='exact')$(select).value='optimized'
 }
 $('prove').disabled=!current||current.study.noSun||Boolean(proofWorker)||runDirty||ready
}
$('prove').addEventListener('click',()=>{
 if(!current||runDirty||proofWorker||current.study.noSun)return
 const input=current
 const fail=()=>{stopProof();proofControls();$('proof-status').textContent='Optimality not established within the verification limit. The quick plan is still available.'}
 try{
  const worker=new Worker(new URL('./exact-worker.js',import.meta.url),{type:'module'})
  proofWorker=worker
  $('proof-status').textContent='HiGHS is checking the candidate layouts…'
  proofControls()
  proofTimer=setTimeout(fail,22000)
  worker.onerror=()=>{if(worker===proofWorker)fail()}
  worker.onmessage=({data:result})=>{
   if(worker!==proofWorker||input!==current)return
   stopProof()
   if(result.state!=='optimal'||result.plan.area<input.plans.optimized.area){fail();return}
   current.plans.exact={...result.plan,covered:new Set(result.plan.covered)}
   proofControls();display()
   $('proof-status').textContent=fmt(result.plan.area)+' m² is optimal for this candidate grid and these constraints. Not a field result.'
  }
  worker.postMessage({options:input.options,limits:{budget:input.params.budget,water:input.params.water}})
 }catch{fail()}
})
function labels(){
 const {hour,budget,water}=localInputs()
 $('otime').value=String(Math.floor(hour)).padStart(2,'0')+':'+String(Math.round((hour%1)*60)).padStart(2,'0')
 $('obudget').value=cash.format(budget);$('owater').value=fmt(water)+' L/wk'
}
function switchPage(focus=false){
 page=routeForHub(location.hash)
 hub.show(page==='overview')
 document.documentElement.dataset.workspace=page
 if(page!=='twin')setInspector(false,false)
 document.querySelectorAll('[data-page]').forEach(v=>v.hidden=v.dataset.page!==page)
 document.querySelectorAll('[data-route]').forEach(a=>{if(a.dataset.route===page)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})
 if(focus){window.scrollTo(0,0);$('workspace').focus({preventScroll:true})}
 if(page==='twin'){
  if(dataset)showMode()
  if(pendingTool){
   const next=pendingTool;pendingTool=null
   if(next==='shade'&&current&&!runDirty&&!current.study.noSun){env.clear();studio.clear();sketch.clear();$('twin-mode').value=$('export-mode').value}
   openTool(next,$('inspector-toggle'));requestRender()
  }
 }
 else {scene?.setActive(false);photo?.setActive(false);tourButton(false)}
}
addEventListener('hashchange',()=>switchPage(true))
// In-page focus links must not replace the SPA's current route fragment.
for(const link of document.querySelectorAll('.skip,[data-in-page]'))link.addEventListener('click',event=>{
 if(event.button!==0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return
 const target=document.getElementById(link.hash.slice(1))
 if(!target||target.closest('[hidden]'))return
 event.preventDefault()
 target.focus({preventScroll:true})
 target.scrollIntoView({block:'start',behavior:'instant'})
})

$('city-paint').addEventListener('change',()=>scene?.setPainted($('city-paint').checked))
const calmPreference=matchMedia('(prefers-reduced-motion: reduce)')
let customMotion=false
const dragPreference=$('invert-walk-drag')
try{dragPreference.checked=localStorage.getItem('verdantiq-drag-forward')==='up'}catch{}
dragPreference.addEventListener('change',()=>{
 scene?.setDragInverted(dragPreference.checked)
 try{localStorage.setItem('verdantiq-drag-forward',dragPreference.checked?'up':'down')}catch{}
})
$('scene-motion').checked=!calmPreference.matches
$('scene-motion').addEventListener('change',()=>{customMotion=true;scene?.setWind($('scene-motion').checked)})
calmPreference.addEventListener('change',event=>{
 if(customMotion)return
 $('scene-motion').checked=!event.matches;scene?.setWind(!event.matches)
})
async function startScene(){
 if(sceneTask)return sceneTask
 sceneTask=(async()=>{
  try{
   const {createScene}=await import('./scene.js')
   scene=await createScene($('scene'),dataset,()=>{
    cameraMode='street'
    for(const id of ['orbit','top','park','street','lygon','skyline'])$(id).setAttribute('aria-pressed',String(id==='street'))
   })
   for(const toggle of document.querySelectorAll('[data-layer]'))scene.setLayer(toggle.dataset.layer,toggle.checked)
   scene.setPainted($('city-paint').checked)
   scene.setWind($('scene-motion').checked)
   scene.setDragInverted(dragPreference.checked)
   scene.setHolo($('dock-holo').getAttribute('aria-pressed')==='true')
   if(cityData)scene.installArchitecture(cityData)
   scene.setActive(page==='twin'&&visualMode!=='photo');if(page==='twin')showMode()
  }catch(error){console.warn(error);sceneError=true;if(page==='twin'&&visualMode!=='photo')showMode()}
 })()
 return sceneTask
}
function showMode({enteringPhoto=false}={}){
 const usePhoto=visualMode==='photo', useCity=visualMode==='architecture'
 $('viewport-mode').textContent=usePhoto?'Photomesh · May 2020':useCity?'City model · mapped, artist-rendered':'Analysis grid · survey geometry'
 $('architecture-mode').setAttribute('aria-pressed',String(useCity))
 $('architecture-key').hidden=!useCity||!cityData
 $('street-label-control').hidden=!useCity
 dragPreference.closest('label').hidden=!useCity
 $('scene-motion-label').hidden=!useCity
 $('city-paint-label').hidden=!useCity
 $('scene-motion-note').hidden=!useCity
 $('mesh-state').hidden=!usePhoto
 if(useCity&&!cityTask)cityTask=(async()=>{
  try{
   const response=await fetch(import.meta.env.BASE_URL+'data/carlton-architecture.json')
   if(!response.ok)throw Error('City buildings HTTP '+response.status)
   const city=await response.json()
   if(!Array.isArray(city.buildings)||!city.buildings.length||city.buildings.length!==city.count||city.origin?.join()!==dataset.origin.join())throw Error('Wrong architecture dataset')
   scene?.installArchitecture(city)
   cityData=city
  }catch(error){console.warn(error);cityError=true}
  if(page==='twin'&&visualMode==='architecture')showMode()
 })()
 $('scene').hidden=usePhoto;$('photo-scene').hidden=!usePhoto
 $('visual-mode').setAttribute('aria-pressed',String(usePhoto));$('analysis-mode').setAttribute('aria-pressed',String(visualMode==='analysis'))
 $('analysis-layers').hidden=usePhoto||useCity;$('photo-quality-row').hidden=!usePhoto;$('visual-guide').hidden=!usePhoto;$('skyline').hidden=!usePhoto
 $('mapkey').hidden=!usePhoto;$('photo-tools').hidden=!usePhoto;$('atlas-tools').hidden=!usePhoto
 $('street').hidden=$('lygon').hidden=!useCity
 if((!usePhoto&&cameraMode==='skyline')||(!useCity&&['street','lygon'].includes(cameraMode)))cameraMode='orbit'
 for(const id of ['orbit','top','park','street','lygon','skyline'])$(id).setAttribute('aria-pressed',String(id===cameraMode))
 if(usePhoto){
  scene?.setActive(false);photo?.setActive(true)
  if(enteringPhoto)photo?.view(cameraMode,true)
  syncStatus()
  if(!photoTask)photoTask=(async()=>{
   try{
    const {createPhotomesh}=await import('./photomesh.js')
    photo=await createPhotomesh($('photo-scene'),dataset.origin,(status)=>{photoStatus=status;syncStatus()},dataset)
    photo.setActive(page==='twin'&&visualMode==='photo');photo.setQuality($('photo-quality').value);photo.setGrade($('cinema-grade').value);for(const [k,on] of Object.entries(atlasFlags))photo.setAtlasLayer(k,on);photo.view(cameraMode,true);for(const [k,on] of Object.entries(photoLayers))photo.setLayer(k,on);renderScene()
   }catch(e){console.error(e);photoStatus='unavailable';syncStatus()}
  })()
 }else{
  photo?.setActive(false);tourButton(false);scene?.setActive(true)
  $('loader').textContent=sceneError?'The 3D view needs WebGL 2. Analyses and exports are still available.':useCity?(cityError?'City model unavailable. Try Analysis grid or Photomesh.':'Loading the municipal building model…'):'Loading the analytical grid…'
  $('loader').hidden=Boolean(scene)&&(!useCity||Boolean(cityData))
  if(!scene)startScene();else {scene.setArchitecture(useCity);scene.view(cameraMode)}
 }
 if(workTool==='photo'&&!usePhoto&&!$('decision-inspector').hidden)setInspector(false,false)
 studio.sync(visualMode)
 syncInspector()
 renderScene()
}
function syncStatus(){
 const node=$('mesh-state'), status=photoStatus
 node.dataset.status=status
 for(const id of ['photo-shade','mesh-lines','pins-layer','crowns-layer','camera-tour'])$(id).disabled=status!=='streaming'
 node.textContent=status==='streaming'?'MUNICIPAL PHOTOMESH ACTIVE':status==='unavailable'?'PHOTOMESH NOT AVAILABLE':'AWAITING MUNICIPAL TILES'
 if(visualMode!=='photo')return
 $('loader').hidden=status==='streaming'
 $('loader').textContent=status==='unavailable'?'The municipal stream did not load. Try City model or Analysis grid.':'Loading real municipal mesh tiles and textures…'
}
$('architecture-mode').addEventListener('click',()=>{visualMode='architecture';if(dataset)showMode()})
$('visual-mode').addEventListener('click',()=>{env.clear();studio.clear();sketch.clear();const enteringPhoto=visualMode!=='photo';visualMode='photo';if(dataset)showMode({enteringPhoto})})
$('analysis-mode').addEventListener('click',()=>{visualMode='analysis';if(dataset)showMode()})
$('heat-bands').replaceChildren(...heatKey.map(([color,label])=>{
 const item=el('span',label), line=el('i')
 line.style.backgroundColor=color;item.prepend(line);return item
}))
const noHeatLegend=heat=>heat?.thermal.kind==='tree-view'
const removedMode=heat=>heat?.thermal.kind==='removed'||noHeatLegend(heat)
function renderScene(){
 if(!current||page!=='twin')return
 const heat=sketch.scene()||studio.scene()||env.scene(), shadeMode=$('twin-mode').value
 const baseline=!heat&&shadeMode==='existing'
 const {study,sun}=heat||current,p=heat?.plan??current.plans[shadeMode]
 const title=heat?(heat.loss||heat.sketch||heat.compound?heat.name:'Planting · '+heat.name):names[shadeMode]
 const hasResult=Boolean(heat)||!baseline
 $('inspector-map-name').textContent=title
 $('reset-analysis').hidden=!hasResult
 $('report-open').hidden=!hasResult||Boolean(heat?.sketch||heat?.compound)||(!heat&&(runDirty||study.noSun))
 $('short-results').hidden=!hasResult||removedMode(heat)
 $('heat-key').hidden=!heat||visualMode==='photo'||noHeatLegend(heat)
 const difference=heat?.thermal.kind==='delta'
 const removed=heat?.thermal.kind==='removed'
 $('heat-key').dataset.preview=String(Boolean(heat?.neural))
 $('heat-key').dataset.layer=removed?'removed':difference?'delta':'absolute'
 $('heat-map-title').textContent=heat?(heat.neural?'NEURAL PREVIEW · UTCI CHANGE':(removed?'2021 CANOPY MASK · ':difference?'UTCI CHANGE · ':'MODELED UTCI · ')+heat.name.toUpperCase()):'MODELED UTCI'
 const bands=$('heat-bands'), absolute=Boolean(heat&&!difference&&!removed)
 bands.hidden=!absolute
 for(const id of ['heat-key-low','heat-key-mid','heat-key-high'])$(id).hidden=absolute
 $('heat-key-low').textContent=removed?'':difference?'≤−4°C':'<26°C'
 $('heat-key-mid').textContent=removed?'Cells removed':difference?'0°C':'32°C'
 $('heat-key-high').textContent=removed?'':difference?'≥+4°C':'38°C+'
 document.documentElement.dataset.heat=String(Boolean(heat))
 $('twin-mode').disabled=false
 $('short-metric').textContent=difference?' mean UTCI change':heat?' modeled mean UTCI':' estimated added shade'
 const meanDelta=difference?heat.thermal.grid.reduce((sum,value)=>sum+value,0)/heat.thermal.grid.length:0
 $('solar').textContent=(sun.altitude*180/Math.PI).toFixed(1)+'°'
 $('twin-area').textContent=heat?'See thermal results':study.noSun?'Not available':fmt(p.area)+' m²'
 $('short-mode').textContent=title
 $('short-area').textContent=heat?(difference?signedDelta(meanDelta):p.mean.toFixed(1))+'°C':study.noSun?'—':fmt(p.area)+' m²'
 $('short-sites').textContent=baseline?'Municipal snapshots':heat?.loss?'Same weather · model only':runDirty&&!heat?'Last applied shade scenario':fmt(p.picks.length)+(p.picks.length===1?' proposed site':' proposed sites')
 $('twin-time').textContent=heat?'Thermal overlay uses controlled weather, not current station conditions.':current.params.date+' · '+current.clock+' AEST. Shade cells are modeled separately from renderer lighting.'
 if(visualMode!=='photo')scene?.update(study,p,sun,heat?.thermal)
 else photo?.setPlan(p,study)
 const candidates=$('candidate-list');candidates.replaceChildren()
 if(!p.picks.length)candidates.append(el('li',heat?.loss?'Canopy removal is a controlled experiment, not a planting plan.':'No proposals in this plan.','hint'))
 const seen=new Set()
 for(const [i,item] of p.picks.entries()){
  const fresh=item.covers.filter(n=>!seen.has(n));item.covers.forEach(n=>seen.add(n))
  const li=el('li'),button=el('button');button.type='button';button.append(el('span','0'+(i+1)+' / '+item.profile.name),el('span',heat?fmt(item.profile.water)+' L/wk':fmt(fresh.length*4)+' m² added'))
  button.title=heat?'Locate this thermal scenario planting':'Estimated incremental shade in plan order; locate this candidate'
  button.addEventListener('click',()=>{setInspector(false);tourButton(false);if(visualMode==='photo'){if(photo)photo.focus(i);else photoTask?.then(()=>photo?.focus(i))}else scene?.focus(item.p)})
  li.append(button);candidates.append(li)
 }
}
function el(tag,text,className){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node}
function decisionSummary(){
 if(!current)return
 const {study,plans}=current,p=plans.optimized
 const usable=!study.noSun&&!runDirty
 for(const [key,value] of Object.entries({count:p.picks.length,cost:cash.format(p.cost),water:fmt(p.water)+' L/wk',shade:fmt(p.area)+' m²'})){
  $('hub-decision-'+key).textContent=usable?value:'—'
 }
 $('hub-decision-note').textContent=runDirty?'The inputs changed. Run the comparison again before reviewing a result.':study.noSun?'No daylight in this scenario. Choose a daylight hour to compare added shade.':'Last applied shade-aware plan. This is a model result, not measured cooling or a planting approval.'
}
function showWalk(){
 const result=current.walk
 $('walk-export').disabled=runDirty||result.state!=='ready'||!result.optimized.picks.length
 $('walk-shade-detail').textContent=''
 if(runDirty){$('walk-shade-result').textContent='Inputs changed. Run comparison to update the footway result.';return}
 if(result.state!=='ready'){
  $('walk-shade-result').textContent=result.state==='no-daylight'?'Choose a daylight hour.':'No usable mapped footway samples for this snapshot.'
  return
 }
 const {uniform,sameProfile,optimized,samples,existing}=result
 const delta=optimized.area-uniform.area
 $('walk-shade-result').textContent=`${fmt(uniform.area)} m² uniform vs ${fmt(optimized.area)} m² best tested, with the same spending and irrigation caps.`
 const unshaded=Math.max(0,(samples-existing)*cell**2-optimized.area)
 $('walk-shade-detail').textContent=`${delta>0?'Estimated gain: '+fmt(delta)+' m².':'No added gain over uniform.'} Medium crowns only: ${fmt(sameProfile.area)} m² with shade-aware placement. ${fmt(unshaded)} m² of sampled footway remains sunlit. Best tested: ${optimized.picks.length} trees · ${cash.format(optimized.cost)} · ${fmt(optimized.water)} L/week.`
}
function display(){
 decisionSummary()
 const {study,plans,sameProfile}=current, peak=Math.max(1,...Object.values(plans).map(p=>p.area))
 $('bars').replaceChildren();$('strategy-table').replaceChildren()
 $('trace-sun').textContent=study.noSun?'No daylight for this time':current.clock+' AEST · '+fmt(study.points.length)+' eligible sample cells'
 $('trace-plan').textContent=study.noSun?'No daylight case':fmt(plans.baseline.area)+' vs '+fmt(plans.optimized.area)+' m² · estimated new shade'
 for(const [mode,name] of Object.entries(names)){
  const p=plans[mode];if(!p)continue
  const row=el('div'), head=el('div',undefined,'bar-head'), bar=el('div',undefined,'barbase'), fill=el('span',undefined,'fill '+mode)
  head.append(el('span',name),el('strong',study.noSun?'—':fmt(p.area)+' m²'))
  fill.style.width=(100*p.area/peak)+'%';bar.append(fill);row.append(head,bar);$('bars').append(row)
  const tr=el('tr');tr.append(el('td',name),el('td',String(p.picks.length)),el('td',cash.format(p.cost)),el('td',fmt(p.water)+' L'));$('strategy-table').append(tr)
 }
 showWalk()
 $('scenario-tag').textContent=study.noSun?'No daylight':current.clock+' AEST'
 $('export').disabled=runDirty||study.noSun
 const profileNote=$('same-profile-note')
 profileNote.hidden=study.noSun||runDirty||!plans.baseline.picks.length
 if(!profileNote.hidden) profileNote.textContent='With medium crowns only: '+fmt(plans.baseline.area)+' m² uniform vs '+fmt(sameProfile.area)+' m² shade-aware. The main comparison also allows different crown sizes.'
 $('summary').textContent=study.noSun?'The sun is below the horizon. Choose a daylight hour.':study.candidates.length+' modeled candidate sites. Shade is not a temperature or cooling prediction.'
 renderScene()
}
function run(){
 labels()
 const params=localInputs();if(!params.date||!$('date').validity.valid)return
 const sun=sunAt(dataset.origin,params.date,params.hour),study=buildStudy(dataset,sun),opts=makeOptions(study,sun)
 stopProof();runDirty=false
 const {baseline,optimized,sameProfile}=compareShadePlans(opts,params)
 current={study,sun,params,options:opts,sameProfile,walk:pedestrianComparison(dataset,sun,params,roadSurfaces),clock:$('otime').value,plans:{existing:empty,baseline,optimized}}
 proofControls();$('proof-status').textContent='Use open-source HiGHS to check whether the quick plan is optimal for this model.'
 display()
}
;['date','hour','budget','water'].forEach(id=>$(id).addEventListener('input',()=>{
 labels()
 if(!current)return
 stopProof();runDirty=true
 decisionSummary()
 const hadProof=Boolean(current.plans.exact)
 delete current.plans.exact
 proofControls()
 if(hadProof)display();else requestRender()
 $('export').disabled=true
 $('same-profile-note').hidden=true
 showWalk()
 $('summary').textContent='Inputs changed. Showing the last applied scenario. Run comparison to update the results.'
 $('proof-status').textContent='Run comparison before proving or exporting the updated layout.'
}))
$('controls').addEventListener('submit',e=>{e.preventDefault();if(dataset)run()})
$('twin-mode').addEventListener('change',()=>{env.clear();studio.clear();sketch.clear();requestRender()})
$('reset-analysis').addEventListener('click',()=>{
 env.clear(true);studio.clear();sketch.clear();$('twin-mode').value='existing';requestRender();$('inspector-toggle').focus()
})
for(const [id,k] of [['photo-shade','shade'],['mesh-lines','wireframe'],['pins-layer','pins'],['crowns-layer','crowns']]){
 $(id).addEventListener('click',()=>{const on=!photoLayers[k];photoLayers[k]=on;$(id).setAttribute('aria-pressed',String(on));photo?.setLayer(k,on);if(k==='shade')$('overlay-legend').hidden=!on;if(k==='crowns')$('crowns-legend').hidden=!on})
}
for(const id of ['orbit','top','park','street','lygon','skyline'])$(id).addEventListener('click',()=>{cameraMode=id;tourButton(false);if(visualMode==='photo')photo?.view(id);else scene?.view(id);for(const other of ['orbit','top','park','street','lygon','skyline'])$(other).setAttribute('aria-pressed',String(other===id))})
function toggleLayer(key,on){
 for(const node of document.querySelectorAll('[data-layer="'+key+'"],[data-dock-layer="'+key+'"]'))node.checked=on
 scene?.setLayer(key,on)
}
for(const checkbox of document.querySelectorAll('[data-layer]')) checkbox.addEventListener('change',()=>toggleLayer(checkbox.dataset.layer,checkbox.checked))
function exportShade(mode){
 if(!current||runDirty||current.study.noSun)return
 const {sun,params,plans,walk}=current, p=mode==='footway'?walk.optimized:plans[mode], [lon,lat]=dataset.origin
 if(!p||(mode==='footway'&&!p.picks.length))return
 const fromLocal=([x,z])=>[lon+x/(111320*Math.cos(lat*Math.PI/180)),lat-z/111000]
 const features=p.picks.map(t=>({type:'Feature',geometry:{type:'Point',coordinates:fromLocal(t.p)},properties:{profile:t.profile.name,cost_aud:t.profile.cost,water_l_week:t.profile.water,scenario_assumption:true}}))
 const blob=new Blob([JSON.stringify({type:'FeatureCollection',scenario:{mode,params,simulation_utc:sun.time,new_shade_m2:p.area,estimated_cost_aud:p.cost,assumed_water_l_week:p.water,dataset_snapshot:dataset.accessed,...(mode==='footway'?{objective:'Modeled added shade on mapped footway samples only',footway_snapshot:roadSurfaces.snapshot,footway_source:roadSurfaces.source,uniform_shade_m2:walk.uniform.area,modeled_only:true}:{}),...(mode==='exact'?{optimality_scope:'Maximized modeled new shade over this candidate grid and constraints; not a field outcome'}:{})},features},null,2)],{type:'application/geo+json'})
 const a=document.createElement('a');a.download='verdantiq-'+mode+'.geojson';a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('export').addEventListener('click',()=>exportShade($('export-mode').value))
$('walk-export').addEventListener('click',()=>exportShade('footway'))
async function load(){
 labels()
 try{
  const response=await fetch(import.meta.env.BASE_URL+'data/carlton.json');if(!response.ok)throw Error('Snapshot HTTP '+response.status)
  dataset=assertSnapshot(await response.json())
  $('hero-trees').textContent=fmt(dataset.sources.trees.sourceRows)
  $('hero-buildings').textContent=fmt(dataset.sources.buildings.sourceRows)
  $('hero-layers').textContent=Object.keys(dataset.sources).length
  $('trace-data').textContent=Object.keys(dataset.sources).length+' source layers · snapshot '+dataset.accessed
  for(const s of Object.values(dataset.sources)){
   const u=new URL(s.url);if(u.origin!=='https://data.melbourne.vic.gov.au')continue
   const row=el('tr'), name=el('td'), a=el('a',s.name);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';name.append(a)
   row.append(name,el('td',fmt(s.sourceRows)),el('td',s.license));$('sources').append(row)
  }
  $('snapshot-date').textContent='Snapshot retrieved '+dataset.accessed+'. Counts are source records, not distinct buildings or active planting sites.'
  env.init(dataset);studio.init(dataset);sketch.init(dataset);$('run').disabled=false;run();if(page==='twin')showMode()
 }catch(error){
  console.error(error);$('loader').textContent='Could not load the city snapshot. Reload to retry.'
  $('summary').textContent='City snapshot unavailable. Reload to retry.'
  $('snapshot-date').textContent='City snapshot unavailable.'
 }
}
const studio=studioControls({
 showInspector:setInspector,setStyle:on=>scene?.setHolo(on),canPresent:()=>presenting('loss'),
 showLoss(){env.clear();sketch.clear();$('twin-mode').value='existing';if(visualMode==='photo'){visualMode='architecture';showMode()}else requestRender()},
 focus:point=>scene?.focus(point),redraw:requestRender,
})
const env=environmentalControls(on=>{
 if(on){studio.clear();sketch.clear();$('twin-mode').value='existing'}
 if(on&&visualMode==='photo'){visualMode='architecture';showMode()}
 else requestRender()
},()=>presenting('planting'),(point,keepEvidence=false)=>{scene?.focus(point);if(!keepEvidence&&matchMedia('(max-width: 700px)').matches)setInspector(false)})
$('scene').addEventListener('verdantiq-site-inspect',event=>{
 openTool('planting',$('inspector-toggle'),false)
 env.inspectSite(event.detail)
})
const sketch=heatSketch({
 canPresent:()=>presenting('sketch'),
 onMap(){env.clear();studio.clear();$('twin-mode').value='existing';if(visualMode==='photo'){visualMode='architecture';showMode()}else requestRender()},
 onLocate(point){if(visualMode==='photo'){visualMode='architecture';showMode()}scene?.focus(point);if(matchMedia('(max-width: 700px)').matches)setInspector(false)},
 redraw:requestRender
})
function reportForVisibleMap(){
 if(page!=='twin'||!current||!dataset||sketch.scene())return null
 const loss=studio.reporting()
 if(loss)return loss
 const planting=env.reporting()
 if(planting)return planting
 const mode=$('twin-mode').value
 if(runDirty||mode==='existing'||!current.plans[mode])return null
 return shadeReport({current,mode,name:names[mode],dataset})
}
setupReport(reportForVisibleMap,()=>dataset)
switchPage()
load()
