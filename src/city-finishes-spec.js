export const surfaceKit=Object.freeze({
 asphalt:{metres:3.4,normal:.67},
 brick:{metres:2.25,normal:.74},
 paving:{metres:3.2,normal:.52}
})
export function wallUV([x,y,z],[nx,,nz]){
 return [Math.abs(nx)>Math.abs(nz)?z:x,y]
}
export const trimDepth=(near,tower)=>near?(tower?.115:.24):0
