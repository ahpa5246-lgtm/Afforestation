const routes=new Set(['overview','twin','plans','evidence'])
export function routeForHub(hash){
 const route=hash.slice(1)
 return routes.has(route)?route:route==='workspace'?'twin':'overview'
}
export const shouldRotate=(active,visible,paused,reduced)=>active&&visible&&!paused&&!reduced


export function meshPulse(angle){
 const phase=angle/Math.PI+.28
 const signal=(1-Math.cos(phase*Math.PI*2))*.5
 const t=Math.max(0,Math.min(1,(signal-.12)/.76))
 return t*t*(3-2*t)
}
