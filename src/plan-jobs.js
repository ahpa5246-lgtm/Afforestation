const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{24}$/.test(id)
const temporary=error=>error instanceof TypeError||[408,429,502,503,504].includes(error?.status)

export async function followPlanJob(id,{request,wait,signal,onRetry}){
 if(!validId(id))throw Error('The server returned an invalid calculation reference.')
 let consecutive=0
 while(true){
  await wait(2200*2**Math.min(consecutive,2),signal)
  signal?.throwIfAborted()
  let response
  try{response=await request('jobs/'+id,null,signal)}
  catch(error){
   signal?.throwIfAborted()
   if(!temporary(error)||consecutive>=3)throw error
   consecutive++
   onRetry?.()
   continue
  }
  if(response.status!==202)return response.data
  if(response.data?.jobId!==id)throw Error('The server returned a different calculation reference.')
  consecutive=0
 }
}
