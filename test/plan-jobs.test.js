import test from 'node:test'
import assert from 'node:assert/strict'
import {followPlanJob} from '../src/plan-jobs.js'

const id='abcdefghijklmnopqrstuvwx'
const delay=async()=>{}
const pending={status:202,data:{jobId:id}}
const temporary=()=>Object.assign(Error('Temporary error'),{status:503})

test('transient status failure resumes the same running plan without a second submission',async()=>{
 const requests=[], waits=[], sequence=[temporary(),pending,new TypeError('Offline'),{status:200,data:{best:'existing'}}]
 let retries=0
 const result=await followPlanJob(id,{wait:async t=>waits.push(t),onRetry:()=>retries++,
  request:async (path,body)=>{requests.push([path,body]);const answer=sequence.shift();if(answer instanceof Error)throw answer;return answer}})
 assert.deepEqual(result,{best:'existing'})
 assert.equal(retries,2)
 assert.deepEqual(waits,[2200,4400,2200,4400])
 assert.deepEqual(requests,Array(4).fill(['jobs/'+id,null]))
})

test('expired, mismatched and cancelled planning jobs do not retry or return stale data',async()=>{
 let n=0
 await assert.rejects(followPlanJob(id,{wait:delay,request:async()=>{n++;throw Object.assign(Error('Expired'),{status:404})}}),/Expired/)
 assert.equal(n,1)
 await assert.rejects(followPlanJob(id,{wait:delay,request:async()=>({status:202,data:{jobId:id.toUpperCase()}})}),/different/)
 const stop=new AbortController()
 await assert.rejects(followPlanJob(id,{signal:stop.signal,wait:async()=>{stop.abort(Error('Edited inputs'))},
  request:async()=>{throw Error('Unexpected request')}}),/Edited inputs/)
 let attempts=0
 await assert.rejects(followPlanJob(id,{wait:delay,request:async()=>{attempts++;throw temporary()}}),/Temporary/)
 assert.equal(attempts,4)
})
