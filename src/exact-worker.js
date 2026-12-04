import loadHighs from 'highs'
import wasmUrl from 'highs/runtime?url'
import {solveExact} from './exact.js'

self.onmessage=async({data:{options,limits}})=>{
 try{
  const solver=await loadHighs({locateFile:file=>file.endsWith('.wasm')?wasmUrl:file})
  self.postMessage(solveExact(solver,options,limits))
 }catch{
  self.postMessage({state:'unverified',reason:'Solver unavailable or result failed verification'})
 }
}
