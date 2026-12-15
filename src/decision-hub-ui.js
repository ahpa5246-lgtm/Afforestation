import {goalTone} from './hub-policy.js'
export function prepareHub(root){
 const stage=root.querySelector('#hub-tree')
 const modeButtons=[...root.querySelectorAll('[data-hub-tone]')]
 const pause=root.querySelector('#hub-pause')
 const controls=root.querySelector('.hub-specimen-controls')
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 let scene,loading,active=false,paused=false,choice='auto'
 function tone(mode,committed=false){
  if(committed){
   choice=mode
   for(const button of modeButtons)button.setAttribute('aria-pressed',String(button.dataset.hubTone===mode))
  }
  stage.dataset.tone=mode
  scene?.tone(mode)
 }
 tone(choice,true)
 for(const button of modeButtons)button.addEventListener('click',()=>tone(button.dataset.hubTone,true))
 for(const link of root.querySelectorAll('[data-hub-goal]')){
  const preview=()=>tone(goalTone(link.dataset.hubGoal))
  const reset=()=>{if(!link.matches(':hover,:focus-visible'))tone(choice)}
  link.addEventListener('pointerenter',preview);link.addEventListener('focus',preview)
  link.addEventListener('pointerleave',reset);link.addEventListener('blur',reset)
 }
 function update(){
  pause.hidden=!scene||motion.matches
  scene?.state(active,paused,motion.matches)
 }
 pause.addEventListener('click',()=>{
  paused=!paused
  pause.setAttribute('aria-pressed',String(paused))
  pause.setAttribute('aria-label',paused?'Resume tree rotation':'Pause tree rotation')
  pause.firstElementChild.textContent=paused?'▶':'Ⅱ'
  update()
 })
 motion.addEventListener('change',update)
 return {show(on){
  active=on
  if(active&&!loading){
   loading=import('./decision-hub-tree.js').then(({mountHubTree})=>{
    scene=mountHubTree(stage)
    if(scene){tone(stage.dataset.tone);update()}
    else controls.hidden=true
   }).catch(()=>{stage.dataset.render='static';controls.hidden=true})
  }
  update()
 }}
}
