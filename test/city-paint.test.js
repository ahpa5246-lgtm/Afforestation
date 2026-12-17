import {test} from 'node:test'
import assert from 'node:assert/strict'
import {paintVisible} from '../src/city-paint.js'

test('paint is a display treatment limited to perspective municipal model views',()=>{
 const scene={enabled:true,architecture:true,camera:'lygon'}
 assert.equal(paintVisible(scene),true)
 for(const state of [{enabled:false},{architecture:false},{camera:'top'},{camera:'candidate'},{holographic:true},{analytical:true}]){
  assert.equal(paintVisible({...scene,...state}),false)
 }
})
