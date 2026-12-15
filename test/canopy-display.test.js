import test from 'node:test'
import assert from 'node:assert/strict'
import {inventoryLoss,projectInstances} from '../src/canopy-display.js'
const data=[{id:'crown',p:[0,0],dbh:30},{id:'later',p:[20,20]},{id:'outside',p:[90,60]},{id:'edge',p:[-40,0]}]
const area={extent:[-41,-41,41,41],cells:[[0,0]],removed:4,before:12}
test('100% clears drawn trees in the study area only; persisted inventory stays unchanged',()=>{
 const lost=inventoryLoss(data,{...area,removed:12})
 assert.deepEqual([...lost],['crown','later','edge'])
 assert.equal(data.length,4)
})
test('partial loss hides only approximate crown intersections; zero and before restore all',()=>{
 assert.deepEqual([...inventoryLoss(data,area)],['crown'])
 assert.equal(inventoryLoss(data,{...area,cells:[],removed:0}).size,0)
 assert.equal(inventoryLoss(data,null).size,0)
})
test('tree instances move out of view and restore their original height, never changing grass',()=>{
 const flat=new Float32Array(32);flat[13]=4;flat[29]=8
 projectInstances({array:flat,base:[4,8],owners:['crown','outside']},new Set(['crown']))
 assert.deepEqual([flat[13],flat[29]],[-10000,8])
 projectInstances({array:flat,base:[4,8],owners:['crown','outside']},new Set())
 assert.deepEqual([flat[13],flat[29]],[4,8])
})
