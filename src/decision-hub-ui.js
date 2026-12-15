export function prepareHub(root){
 const stage=root.querySelector('#hub-tree')
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 let scene,loading,active=false
 function update(){scene?.state(active,motion.matches)}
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
