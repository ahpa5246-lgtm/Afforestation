import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import * as grove from '../src/proposed-grove.js'
import {profiles} from '../src/model.js'

test('three illustrated crown species create distinct real meshes at plan coordinates',()=>{
 const picks=['Allocasuarina verticillata','Eucalyptus leucoxylon','Eucalyptus sideroxylon']
  .map((species,i)=>({species,siteId:i+1,p:[-8+i*16,12],profile:profiles[i]}))
 const next=grove.proposedGrove(picks)
 assert.equal(next.children.length,3)
 assert.deepEqual(next.children.map(n=>[n.position.x,n.position.z]),picks.map(p=>p.p))
 assert.deepEqual(next.children.map(n=>n.userData.species),picks.map(p=>p.species))
 assert.deepEqual(next.children.map(n=>n.children.filter(m=>m.name==='painted foliage').length),[7,9,11])
 for(const [i,tree] of next.children.entries()){
  const bounds=new THREE.Box3().setFromObject(tree,true)
  assert.ok(bounds.max.y<=picks[i].profile.height+.4)
  assert.ok(bounds.max.y>picks[i].profile.height*.65)
  assert.ok(tree.children.filter(m=>m.name==='branch').length>=4)
 }
 assert.equal(grove.proposedGrove([]).children.length,0)
})
