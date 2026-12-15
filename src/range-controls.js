// Native inputs remain the source of truth: no change to simulation values or keyboard semantics.
export function rangeFraction(input){
 const min=Number(input.min||0), max=Number(input.max||100), value=Number(input.value)
 return max>min?Math.min(1,Math.max(0,(value-min)/(max-min))):0
}
export function installRangeControls(root){
 for(const input of root.querySelectorAll('input[type=range]')){
  const track=root.createElement('div');track.className='instrument-range'
  input.before(track);track.append(input)
  const ticks=root.createElement('div');ticks.className='instrument-ticks';ticks.setAttribute('aria-hidden','true')
  for(let i=0;i<5;i++){const tick=root.createElement('i');ticks.append(tick)}
  const bounds=root.createElement('div');bounds.className='instrument-bounds';bounds.setAttribute('aria-hidden','true')
  for(const n of [input.min,input.max]){const el=root.createElement('span');el.textContent=n;bounds.append(el)}
  track.append(ticks,bounds)
  const sync=()=>input.style.setProperty('--range-fill',(rangeFraction(input)*100)+'%')
  input.addEventListener('input',sync);input.addEventListener('change',sync)
  input.form?.addEventListener('reset',()=>queueMicrotask(sync))
  sync()
 }
}
