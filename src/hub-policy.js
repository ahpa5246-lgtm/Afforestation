const routes=new Set(['overview','twin','plans','evidence'])
export function routeForHub(hash){
 const route=hash.slice(1)
 return routes.has(route)?route:route==='workspace'?'twin':'overview'
}
export const shouldRotate=(active,visible,reduced)=>active&&visible&&!reduced

// Fixed field at the front-right of the illustration. Neither the field nor its lattice rotates.
export const FRONT_MESH=Object.freeze({x:.72,y:.02,z:.69,from:.35,to:1.25})
export function frontMeshWeight(x,y,z){
 const field=x*FRONT_MESH.x+y*FRONT_MESH.y+z*FRONT_MESH.z
 const t=Math.max(0,Math.min(1,(field-FRONT_MESH.from)/(FRONT_MESH.to-FRONT_MESH.from)))
 return t*t*(3-2*t)
}
