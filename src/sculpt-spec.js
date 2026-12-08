export const kitNames=['heritage_window','brick_window','modern_window','shop_portal','heritage_pier']
export const chooseWindow=(tower,seed)=>tower?'modern_window':['heritage_window','brick_window','heritage_window','modern_window'][seed%4]
export const frontDepth=tower=>tower?.90:1.55
export const mouldingOrigin=(x,z,ux,uz,nx,nz,offset,depth=.013)=>[x+ux*offset+nx*depth,z+uz*offset+nz*depth]
