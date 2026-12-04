import {cp, mkdir} from 'node:fs/promises'
const source=new URL('../node_modules/cesium/Build/Cesium/',import.meta.url)
const dest=new URL('../public/runtime/cesium/',import.meta.url)
await mkdir(dest,{recursive:true})
for(const p of ['Cesium.js','Assets','Workers','ThirdParty','Widgets']){
 await cp(new URL(p,source),new URL(p,dest),{recursive:true})
}
