import {sunAt} from './model.js'
import {lossReport} from './report-data.js'
const $=id=>document.getElementById(id)
const fmt=new Intl.NumberFormat('en-AU')
const signed=n=>(Math.abs(n)<.005?'0.00':(n>0?'+':'')+n.toFixed(2))
const tabs=[...document.querySelectorAll('[data-dock-tab]')]
const items=[...document.querySelectorAll('#dock-layers [data-layer]')]
export function studioControls({showInspector,setStyle,showLoss,focus,redraw,canPresent}) {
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
 $('dock-holo').addEventListener('click',()=>{holo=!holo;$('dock-holo').setAttribute('aria-pressed',String(holo));setStyle(holo)})
 const format=m=>fmt.format(m)+' m²'
 function clear(){
  if(!shown)return
  shown=false;$('loss-clear').textContent='Show simulation';redraw()
 }
 function paint(){
  if(!result)return
  const d=result
  const stats=[
   [signed(d.impact.total.deltaMean)+'°C','Average change in outdoor heat stress'],
   [format(d.canopy.removed),'2021 canopy area removed']
  ]
  $('loss-metrics').replaceChildren(...stats.map(([v,name])=>{
   const box=document.createElement('div'), a=document.createElement('strong'), b=document.createElement('small')
   a.textContent=v;b.textContent=name;box.append(a,b);return box
  }))
  $('loss-method').textContent=d.engine+' · same weather before and after · model, not a forecast.'
  const p=d.impact.paths,s=d.impact.square
  $('loss-impact').textContent='Average heat-stress change (UTCI): '+signed(s.deltaMean)+'°C in the square and '+signed(p.deltaMean)+'°C on nearby paths outside the square bounds. '+format(d.impact.total.entered38)+' of studied ground crosses the 38°C UTCI threshold for very strong heat stress.' 
  $('loss-hotspots').replaceChildren(...[[s,'Show the square'],[p,'Show nearby paths']].filter(([seg])=>seg.point).map(([seg,where])=>{
   const button=document.createElement('button')
   button.type='button';button.textContent=`${where} · peak ${signed(seg.peak)}°C ↗`
   button.addEventListener('click',()=>{$('loss-view').value='delta';activate();focus(seg.point);if(matchMedia('(max-width: 700px)').matches)showInspector(false)})
   return button
  }))
 }
 function activate(){
  if(!result)return
  shown=true;$('loss-clear').textContent='Return to the original map';showLoss()
 }
 $('loss-view').addEventListener('change',activate)
 for(const b of document.querySelectorAll('[data-loss-quick]'))b.addEventListener('click',()=>{
  const slider=$('loss-percent')
  slider.value=b.dataset.lossQuick;slider.dispatchEvent(new Event('input',{bubbles:true}))
 })
 $('loss-clear').addEventListener('click',()=>shown?clear():activate())
 for(const id of ['loss-percent','loss-weather','loss-pattern']){
  $(id).addEventListener('input',()=>{
   $('loss-percent-label').value=$('loss-percent').value+'%'
   abort?.abort();abort=null;clear();result=null;resultNode.hidden=true
   $('loss-run').disabled=!snapshot;status.textContent='Run again to see the new result.'
  })
 }
 form.addEventListener('submit',async event=>{
  event.preventDefault()
  if(!snapshot||abort)return
  clear();result=null;resultNode.hidden=true
  const controller=new AbortController();abort=controller
  const timer=setTimeout(()=>controller.abort('timeout'),60000)
  $('loss-run').disabled=true;status.textContent='Comparing heat before and after…'
  try{
   const url=new URL('api/canopy-loss',new URL(import.meta.env.BASE_URL,location.href))
   const res=await fetch(url,{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},
    body:JSON.stringify({percent:+$('loss-percent').value,case:$('loss-weather').value,pattern:$('loss-pattern').value})})
   if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Start the environmental review server to run canopy loss.')
   const body=await res.json()
   if(!res.ok)throw Error(body.error||'Simulation unavailable.')
   if(abort!==controller)return
   result=body;$('loss-view').value='trees';resultNode.hidden=false
   status.textContent=body.percent===0?'No trees removed. Both maps are identical.':body.percent+'% tree-cover loss modeled.'
   paint()
   if(canPresent()){
    activate()
    const tray=$('decision-inspector')
    tray.scrollTop+=Math.max(0,resultNode.getBoundingClientRect().top-tray.getBoundingClientRect().top-210)
   }else $('loss-clear').textContent='Show simulation'
  }catch(error){if(abort===controller)status.textContent=controller.signal.aborted?'Simulation timed out. Try again shortly.':error.message}
  finally{clearTimeout(timer);if(abort===controller){abort=null;$('loss-run').disabled=false}}
 })
 $('loss-export').addEventListener('click',()=>{
  if(!result||!snapshot)return
  const d=result,[lon,lat]=snapshot.origin
  const features=d.points.map(([x,z],i)=>({type:'Feature',geometry:{type:'Point',coordinates:[lon+x/(111320*Math.cos(lat*Math.PI/180)),lat-z/111000]},
   properties:{baseline_utci_c:d.before.grid[i],after_utci_c:d.after.grid[i],delta_utci_c:d.change[i],sample_cell_m2:4}}))
  const url=URL.createObjectURL(new Blob([JSON.stringify({type:'FeatureCollection',scenario:{...d.forcing,canopy_removed_percent:d.percent,pattern:d.pattern,canopy_vintage:d.canopy.snapshot,engine:d.engine,snapshot_retrieved:snapshot.accessed,not_health_prediction:true},features})],{type:'application/geo+json'}))
  const link=document.createElement('a');link.href=url;link.download='carlton-canopy-loss.geojson';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 })
 return {
  close(){setTab(null)},escape(){if(!active)return false;setTab(null,true);return true},clear,
  active(){return shown},
  init(data){snapshot=data;$('loss-run').disabled=false;status.textContent=''},
  sync(mode){
   for(const node of items)node.disabled=mode==='photo'||node.dataset.layer==='canopy'&&mode!=='analysis'
   $('dock-holo').disabled=mode!=='architecture'
   $('dock-photo').hidden=mode!=='photo'
   $('dock-layer-note').textContent=mode==='photo'?'Use the Photomesh tools for this source.':'Holographic survey changes styling, not the analysis.'
  },
  reporting(){
   return shown&&result?lossReport({result,view:$('loss-view').value,dataset:snapshot}):null
  },
  scene(){
   if(!shown||!result)return null
   const d=result,v=$('loss-view').value
   const before=v==='before'||v==='before-trees', treesOnly=v==='trees'||v==='before-trees'
   const mode=treesOnly?'tree-view':v==='delta'?'delta':v==='removed'?'removed':'absolute'
   const stat=before?d.before:d.after
   return {study:{points:[],shaded:[],noSun:false},sun:sunAt(snapshot.origin,d.forcing.date,d.forcing.hour),
    plan:{picks:[],covered:new Set(),mean:stat.mean},name:before?'Before tree loss':d.percent+'% tree-cover loss',
    thermal:{points:treesOnly?[]:mode==='removed'?d.canopy.cells:d.points,grid:treesOnly?[]:mode==='delta'?d.change:stat.grid,kind:mode,
      lossScenario:before?null:d.canopy},loss:true}

  }
 }
}
