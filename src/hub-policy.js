const routes=new Set(['overview','twin','plans','evidence'])
export function routeForHub(hash){
 const route=hash.slice(1)
 return routes.has(route)?route:route==='workspace'?'twin':'overview'
}
export const shouldRotate=(active,visible,paused,reduced)=>active&&visible&&!paused&&!reduced
export const goalTone=goal=>({observe:'scan',understand:'heat',intervene:'natural',compare:'scan',decide:'natural'})[goal]??'natural'
