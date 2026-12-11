// Original local swatches. Metres are a visual repeat scale, never survey data.
export const swatches=Object.freeze({
 brick:{metres:2.24,base:[233,217,207],seed:13,roughness:.88,bump:.035},
 stone:{metres:3.6,base:[240,229,208],seed:37,roughness:.91,bump:.025},
 render:{metres:5.7,base:[246,239,228],seed:59,roughness:.94,bump:.012},
 tile:{metres:2.8,base:[240,214,203],seed:73,roughness:.79,bump:.044},
 zinc:{metres:4.4,base:[218,229,241],seed:93,roughness:.72,bump:.037},
 paving:{metres:4.8,base:[239,231,213],seed:107,roughness:.93,bump:.024},
 asphalt:{metres:13.2,base:[226,230,238],seed:127,roughness:.99,bump:.013},
 grass:{metres:18,base:[230,238,186],seed:151,roughness:.98,bump:0},
})
const smooth=t=>t*t*(3-2*t)
const wrap=(v,n)=>((v%n)+n)%n
function hash(x,y,seed){
 let n=Math.imul(x+seed,1597334677)^Math.imul(y+seed,3812015801)
 n=Math.imul(n^(n>>>16),0x45d9f3b)
 return ((n^(n>>>16))>>>0)/4294967295
}
function blot(u,v,n,seed){
 const x=u*n,y=v*n,a=Math.floor(x),b=Math.floor(y),s=smooth(x-a),t=smooth(y-b)
 const at=(i,j)=>hash(wrap(i,n),wrap(j,n),seed)
 return (at(a,b)*(1-s)+at(a+1,b)*s)*(1-t)+(at(a,b+1)*(1-s)+at(a+1,b+1)*s)*t
}
function joint(u,v,columns,rows,offset,seed,width){
 const row=Math.floor(v*rows), x=u*columns+(row%2)*offset,y=v*rows-row
 const fx=x-Math.floor(x), edge=Math.min(fx,1-fx,y,1-y)
 return [smooth(Math.min(1,edge/width)),(hash(wrap(Math.floor(x),columns),wrap(row,rows),seed)-.5)*18,y]
}
const grids={brick:[8,16],stone:[4,8],tile:[8,8],paving:[6,6]}
export function paintSwatch(name,height=false){
 const {base,seed}=swatches[name], size=128, pixels=new Uint8ClampedArray(size*size*4)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  // Duplicate end texels to make both borders identical under linear filtering.
  const u=x===size-1?0:x/(size-1),v=y===size-1?0:y/(size-1)
  let wash=(blot(u,v,5,seed)-.5)*24+(blot(u,v,16,seed+1)-.5)*12
  const grain=(hash(x%(size-1),y%(size-1),seed)-.5)*8
  let relief=1,tint=0
  if(grids[name]){
   const [columns,rows]=grids[name]
   const [edge,chip,profile]=joint(u,v,columns,rows,name==='paving'?0:.5,seed,.14)
   relief=edge
   wash+=chip+(name==='tile'?(1-profile)*8:0)-16*(1-edge)
  }else if(name==='zinc'){
   const s=u*8%1
   relief=smooth(Math.min(1,Math.min(s,1-s)/.15))
   wash+=7*Math.cos(s*2*Math.PI)-16*(1-relief)
  }else if(name==='asphalt'){
   wash*=.52
   tint=blot(u,v,9,seed+8)*6
  }else if(name==='grass'){
   wash*=1.46
   tint=(blot(u,v,7,seed+7)-.5)*22
  }
  const i=(x+y*size)*4
  for(let c=0;c<3;c++)pixels[i+c]=height?170+relief*42+wash*.45+grain:base[c]+wash+grain+(c===0?tint:c===2?-tint:0)
  pixels[i+3]=255
 }
 return pixels
}
export const contactDistance=1.6
export const contactWash=height=>1-smooth(Math.max(0,Math.min(1,height/contactDistance)))
