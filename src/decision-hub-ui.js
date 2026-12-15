export function prepareHub(root){
 const stage=root.querySelector('#hub-tree'),pause=root.querySelector('#hub-pause')
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 let scene,loading,active=false,paused=false
 function update(){
  pause.hidden=!scene||motion.matches
  scene?.state(active,paused,motion.matches)
 }
 pause.addEventListener('click',()=>{
  paused=!paused
  pause.setAttribute('aria-label',paused?'Resume tree rotation':'Pause tree rotation')
  pause.textContent=paused?'Resume rotation':'Pause rotation'
  update()
 })
 motion.addEventListener('change',update)
 return {show(on){
  active=on
  if(active&&!loading){
   loading=import('./decision-hub-tree.js').then(({mountHubTree})=>{
    scene=mountHubTree(stage)
    update()
   }).catch(()=>{stage.dataset.render='static'})
  }
  update()
 }}
}
