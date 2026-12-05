import cases from '../eco/cases.json'
import {profiles,sunAt} from './model.js'

const $=id=>document.getElementById(id)
const el=(name,txt)=>{const n=document.createElement(name);if(txt!=null)n.textContent=txt;return n}
const fm=new Intl.NumberFormat('en-AU')
const sign=n=>(n>=0?'+':'')+n.toFixed(2)
async function api(path,body,signal){
 const url=new URL('api/'+path,new URL(import.meta.env.BASE_URL,location.href))
 const res=await fetch(url,{signal,cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
 if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Start the environmental review service to use the sketch.')
 const data=await res.json()
 if(!res.ok)throw Error(data.error||'The sketch could not run.')
 return data
}
const status=s=>$('sketch-status').textContent=s
const option=(value,label)=>{const o=el('option',label);o.value=value;return o}
const sameSite=([x,z],[a,b])=>x===a&&z===b
export function heatSketch({canPresent,onMap,onLocate,redraw}){
 let config=null,loading=null,dataset=null,draft=[],runs={},request=null,visible=null
 const setCapability=(message,retry=false)=>{ $('sketch-capability').textContent=message;$('sketch-retry').hidden=!retry }
 const siteName=i=>{
  const [x,z]=config.sites[i], region=(z<-20?'N':'S')+(x<0?'W':'E')
  return 'Site '+String(i+1).padStart(2,'0')+' · '+region
 }
 function costs(rows=draft){
  const sum=k=>rows.reduce((s,[,,i])=>s+profiles[i][k],0)
  return {cost:sum('cost'),water:sum('water')}
 }
 function limits(){
  const b=$('sketch-budget'), w=$('sketch-water')
  if(!b.value||!w.value||!b.validity.valid||!w.validity.valid)return null
  return {budget:+b.value,water:+w.value}
 }
 function paint(){
  const selected=config?.sites[+$('sketch-site').value]
  const any=config&&dataset
  const caps=limits(), c=costs()
  const fits=caps&&c.cost<=caps.budget&&c.water<=caps.water
  $('sketch-add').disabled=!any||!selected||draft.length===config.maxTrees||draft.some(p=>sameSite(p,selected))
  $('sketch-locate').disabled=!any||!selected
  $('sketch-preview').disabled=!any||!config.available||!draft.length||!fits||Boolean(request)
  $('sketch-verify').disabled=!any||!draft.length||!fits||Boolean(request)
  $('sketch-show-nn').disabled=!runs.preview
  $('sketch-show-physics').disabled=!runs.physics
  $('sketch-show-nn').setAttribute('aria-pressed',String(visible==='preview'))
  $('sketch-show-physics').setAttribute('aria-pressed',String(visible==='physics'))
  $('sketch-output').hidden=!runs.preview&&!runs.physics
  $('sketch-usage').textContent=draft.length
   ?fm.format(c.cost)+' AUD · '+fm.format(c.water)+' L/week'+(fits?'':' · over a cap, or a cap is invalid')
   :'No trees in the sketch.'
  $('sketch-sites').replaceChildren(...draft.map((p,i)=>{
   const li=el('li'), label=el('span',siteName(config.sites.findIndex(t=>sameSite(t,p)))+' · '+profiles[p[2]].name)
   const remove=el('button','Remove');remove.type='button';remove.setAttribute('aria-label','Remove '+label.textContent)
   remove.addEventListener('click',()=>{draft.splice(i,1);invalidate('Site removed. Run the updated sketch.');const target=$('sketch-add').disabled?$('sketch-site'):$('sketch-add');target.focus()})
   li.append(label,remove);return li
  }))
  const evals=runs.preview?.evaluation
  $('sketch-skill').textContent=evals?`Held-out simulator error: ${evals.allMae.toFixed(2)}°C UTCI over all cells; ${evals.affectedMae.toFixed(2)}°C where modeled change reached 1°C. Not a field calibration.`:'Physics result only. This layout is an experiment, not an approved planting plan.'
  const cmp=$('sketch-compare')
  cmp.hidden=!runs.preview||!runs.physics
  if(!cmp.hidden){
   const p=runs.preview.delta, v=runs.physics.delta
   let err=0, localized=0, count=0
   v.forEach((x,i)=>{const d=Math.abs(p[i]-x);err+=d;if(Math.abs(x)>=1){localized+=d;count++}})
   cmp.textContent=`This layout: neural vs. physics mean absolute error ${(err/v.length).toFixed(2)}°C UTCI overall${count?'; '+(localized/count).toFixed(2)+'°C across '+count+' cells with ≥1°C modeled change':''}.`
  }
 }
 function clear(){
  if(visible===null)return
  visible=null;paint();redraw()
 }
 function invalidate(text){
  request?.abort();request=null;runs={};clear();paint()
  status(text)
 }
 function show(key){
  if(!runs[key])return
  visible=key;paint();onMap()
 }
 for(const id of ['sketch-case','sketch-budget','sketch-water'])$(id).addEventListener('input',()=>invalidate('Inputs changed. The previous map no longer applies.'))
 $('sketch-site').addEventListener('change',paint)
 $('sketch-profile').replaceChildren(...profiles.map((p,i)=>option(i,p.name)))
 $('sketch-add').addEventListener('click',()=>{
  if($('sketch-add').disabled)return
  const p=[...config.sites[+$('sketch-site').value],+$('sketch-profile').value]
  if(draft.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<Math.max(8,.85*(profiles[p[2]].radius+profiles[q[2]].radius)))){
   status('Too close to another tree in your sketch. Choose a different site.');return
  }
  const caps=limits(), c=costs([...draft,p])
  if(!caps||c.cost>caps.budget||c.water>caps.water){status('This tree would exceed the budget or water cap.');return}
  draft.push(p);invalidate('Site added. Preview or verify this layout.')
  const next=config.sites.findIndex(t=>!draft.some(q=>sameSite(t,q)))
  if(next!==-1)$('sketch-site').value=String(next)
  paint()
 })
 $('sketch-locate').addEventListener('click',()=>{const p=config?.sites[+$('sketch-site').value];if(p)onLocate(p)})
 $('sketch-show-nn').addEventListener('click',()=>show('preview'))
 $('sketch-show-physics').addEventListener('click',()=>show('physics'))
 async function calculate(key){
  if(request||!limits())return
  const controller=new AbortController();request=controller
  const timer=setTimeout(()=>controller.abort('timeout'),60000)
  paint();status(key==='preview'?'Estimating the neural preview…':'Recomputing the selected layout with SOLWEIG…')
  try{
   const data=await api(key==='preview'?'heat-preview':'heat-sketch-physics',
    {picks:draft,case:$('sketch-case').value,...limits()},controller.signal)
   if(controller!==request)return
   runs[key]=data
   status(key==='preview'?'Approximate preview ready. Use SOLWEIG to verify this layout.':'SOLWEIG result ready. It is still a simulation, not a measured outcome.')
   if(canPresent())show(key)
  }catch(e){if(controller===request)status(controller.signal.aborted?'The run timed out. Try again.':e.message)}
  finally{clearTimeout(timer);if(controller===request){request=null;paint()}}
 }
 $('sketch-preview').addEventListener('click',()=>calculate('preview'))
 $('sketch-verify').addEventListener('click',()=>calculate('physics'))
 function open(){
  if(config||loading)return
  setCapability('Loading candidate sites…')
  loading=api('heat-preview',null,AbortSignal.timeout(8000)).then(r=>{
   if(!Array.isArray(r.sites)||!r.sites.length)throw Error('Candidate grid unavailable.')
   config=r
   $('sketch-site').replaceChildren(...config.sites.map((p,i)=>option(i,siteName(i))))
   setCapability(r.available?'Neural preview available for this pilot.':'No qualified neural model for this dataset. Full SOLWEIG remains available.')
   paint()
  }).catch(e=>setCapability(['AbortError','TimeoutError'].includes(e.name)?'The candidate grid took too long to load.':e.message||'Candidate grid unavailable.',true)).finally(()=>{loading=null})
 }
 $('sketch-retry').addEventListener('click',open)
 return {
  init(site){dataset=site;paint()},
  open,
  clear,
  scene(){
   if(!visible||!runs[visible]||!dataset)return null
   const d=runs[visible], c=cases[d.case]
   const picks=d.picks.map(([x,z,k])=>({p:[x,z],profile:profiles[k],covers:[]}))
   return {study:{points:[],shaded:[],noSun:false},sun:sunAt(dataset.origin,c.date,c.hour),
    plan:{picks,mean:d.delta.reduce((n,x)=>n+x,0)/d.delta.length,covered:new Set()},
    thermal:{kind:'delta',points:d.points,grid:d.delta},name:visible==='preview'?'Neural sketch preview':'SOLWEIG sketch',sketch:true,neural:visible==='preview'}
  }
 }
}
