import {sunAt} from './model.js'
const $=id=>document.getElementById(id)
const fmt=new Intl.NumberFormat('en-AU')
const signed=n=>(Math.abs(n)<.005?'0.00':(n>0?'+':'')+n.toFixed(2))
const tabs=[...document.querySelectorAll('[data-dock-tab]')]
const items=[...document.querySelectorAll('[data-dock-layer]')]
export function studioControls({showInspector,setStyle,setLayer,showLoss,focus,redraw}) {
 let snapshot=null, result=null, shown=false, abort=null, active=null, holo=false
 const form=$('loss-form'), status=$('loss-status'), resultNode=$('loss-results')
 const setTab=(id,restore=false)=>{
  const old=active;active=id
  for(const b of tabs){
   const open=b.dataset.dockTab===id
   b.setAttribute('aria-expanded',String(open));$(b.getAttribute('aria-controls')).hidden=!open
  }
  if(restore)tabs.find(b=>b.dataset.dockTab===old)?.focus()
 }
 for(const b of tabs)b.addEventListener('click',()=>{
  if(active===b.dataset.dockTab){setTab(null,true);return}
  showInspector(false,false);setTab(b.dataset.dockTab)
 })
 for(const b of document.querySelectorAll('[data-dock-close]'))b.addEventListener('click',()=>setTab(null,true))
 for(const [id,panel] of [['dock-plan','env-thermal'],['dock-observe','env-weather']]){
  $(id).addEventListener('click',()=>{setTab(null);showInspector(true);$(panel).open=true;$(panel).querySelector('summary').focus()})
 }
 for(const b of document.querySelectorAll('[data-dock-view]'))b.addEventListener('click',()=>$(b.dataset.dockView).click())
 for(const node of items)node.addEventListener('change',()=>setLayer(node.dataset.dockLayer,node.checked))
 $('dock-holo').addEventListener('click',()=>{holo=!holo;$('dock-holo').setAttribute('aria-pressed',String(holo));setStyle(holo)})
 const format=m=>fmt.format(m)+' m²'
 function clear(){
  if(!shown)return
  shown=false;$('loss-clear').textContent='Show overlay';redraw()
 }
 function paint(){
  if(!result)return
  const d=result
  const stats=[
   [format(d.canopy.removed),'Historical canopy removed'],
   [signed(d.impact.total.deltaMean)+'°C','Mean UTCI change'],
   [format(d.impact.total.entered32),'Newly at or above 32°C UTCI'],
   [format(d.impact.total.entered38),'Newly at or above 38°C UTCI'],
   [format(d.before.severe)+' → '+format(d.after.severe),'Total at or above 38°C UTCI'],
   [format(d.impact.total.warmer1),'At least 1°C higher UTCI']
  ]
  $('loss-metrics').replaceChildren(...stats.map(([v,name])=>{
   const box=document.createElement('div'), a=document.createElement('strong'), b=document.createElement('small')
   a.textContent=v;b.textContent=name;box.append(a,b);return box
  }))
  const p=d.impact.paths,s=d.impact.square
  $('loss-impact').textContent=`Mean UTCI change: ${signed(s.deltaMean)}°C inside the square and ${signed(p.deltaMean)}°C on the surrounding measured footpaths. Areas are not people counts.`
  $('loss-hotspots').replaceChildren(...[[s,'Peek at the square'],[p,'Peek at the footpaths']].filter(([seg])=>seg.point).map(([seg,where])=>{
   const button=document.createElement('button')
   button.type='button';button.textContent=`${where} · peak ${signed(seg.peak)}°C ↗`
   button.addEventListener('click',()=>{activate();focus(seg.point);if(matchMedia('(max-width: 700px)').matches)setTab(null)})
   return button
  }))
 }
 function activate(){
  if(!result)return
  shown=true;$('loss-clear').textContent='Hide overlay';showLoss()
 }
 $('loss-view').addEventListener('change',activate)
 $('loss-clear').addEventListener('click',()=>shown?clear():activate())
 for(const id of ['loss-percent','loss-weather','loss-pattern']){
  $(id).addEventListener('input',()=>{
   $('loss-percent-label').value=$('loss-percent').value+'%'
   abort?.abort();abort=null;clear();result=null;resultNode.hidden=true
   $('loss-run').disabled=!snapshot;status.textContent='Inputs changed. Rerun to refresh the map.'
  })
 }
 form.addEventListener('submit',async event=>{
  event.preventDefault()
  if(!snapshot||abort)return
  clear();result=null;resultNode.hidden=true
  const controller=new AbortController();abort=controller
  const timer=setTimeout(()=>controller.abort('timeout'),60000)
  $('loss-run').disabled=true;status.textContent='Recomputing pedestrian heat with SOLWEIG…'
  try{
   const url=new URL('api/canopy-loss',new URL(import.meta.env.BASE_URL,location.href))
   const res=await fetch(url,{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},
    body:JSON.stringify({percent:+$('loss-percent').value,case:$('loss-weather').value,pattern:$('loss-pattern').value})})
   if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Start the environmental review server to run canopy loss.')
   const body=await res.json()
   if(!res.ok)throw Error(body.error||'Simulation unavailable.')
   if(abort!==controller)return
   result=body;resultNode.hidden=false
   status.textContent=body.percent===0?'0% removed · baseline and experiment are identical.':`${body.engine} · ${body.percent}% canopy loss · not a forecast.`
   paint();activate()
   if(matchMedia('(min-width: 701px)').matches)resultNode.scrollIntoView({block:'nearest'})
  }catch(error){if(abort===controller)status.textContent=controller.signal.aborted?'Simulation timed out. Try again shortly.':error.message}
  finally{clearTimeout(timer);if(abort===controller){abort=null;$('loss-run').disabled=false}}
 })
 $('loss-export').addEventListener('click',()=>{
  if(!result||!snapshot)return
  const d=result,[lon,lat]=snapshot.origin
  const features=d.points.map(([x,z],i)=>({type:'Feature',geometry:{type:'Point',coordinates:[lon+x/(111320*Math.cos(lat*Math.PI/180)),lat-z/111000]},
   properties:{baseline_utci_c:d.before.grid[i],after_utci_c:d.after.grid[i],delta_utci_c:d.change[i],sample_cell_m2:4}}))
  const url=URL.createObjectURL(new Blob([JSON.stringify({type:'FeatureCollection',scenario:{...d.forcing,canopy_removed_percent:d.percent,pattern:d.pattern,canopy_vintage:d.canopy.snapshot,engine:d.engine,not_health_prediction:true},features})],{type:'application/geo+json'}))
  const link=document.createElement('a');link.href=url;link.download='carlton-canopy-loss.geojson';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 })
 return {
  close(){setTab(null)},escape(){if(!active)return false;setTab(null,true);return true},clear,
  active(){return shown},
  init(data){snapshot=data;$('loss-run').disabled=false;status.textContent='Pick a loss pattern and weather preset.'},
  sync(mode){
   for(const b of document.querySelectorAll('[data-dock-view]'))b.setAttribute('aria-pressed',$(b.dataset.dockView).getAttribute('aria-pressed'))
   for(const node of items)node.disabled=mode==='photo'||node.dataset.dockLayer==='canopy'&&mode!=='analysis'
   $('dock-holo').disabled=mode!=='architecture'
   $('dock-layer-note').textContent=mode==='photo'?'Use the Photomesh tools for this source.':'Holographic survey changes styling, not the analysis.'
  },
  scene(){
   if(!shown||!result)return null
   const d=result,v=$('loss-view').value, mode=v==='delta'?'delta':v==='removed'?'removed':'absolute'
   const stat=v==='before'?d.before:d.after
   return {study:{points:[],shaded:[],noSun:false},sun:sunAt(snapshot.origin,d.forcing.date,d.forcing.hour),
    plan:{picks:[],covered:new Set(),mean:stat.mean},name:v==='before'?'Canopy baseline':v==='removed'?'Removed canopy':'Canopy loss',
    thermal:{points:mode==='removed'?d.canopy.cells:d.points,grid:mode==='delta'?d.change:stat.grid,kind:mode,
      losses:v==='before'?null:d.canopy.cells},loss:true}
  }
 }
}
