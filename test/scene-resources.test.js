import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {disposeTransientLayer} from '../src/scene-resources.js'

test('disposing a replaced tree or heat layer frees instance buffers, without freeing shared scene geometry',()=>{
 const root=new T.Group(),layer=new T.Group()
 root.add(layer)
 const shared=new T.BoxGeometry(), unique=new T.PlaneGeometry()
 const material=new T.MeshBasicMaterial(), one=new T.InstancedMesh(shared,material,2), two=new T.InstancedMesh(unique,material,3)
 layer.add(one,two)
 const events=[]
 for(const [name,object] of Object.entries({shared,unique,material,one,two}))object.addEventListener('dispose',()=>events.push(name))
 disposeTransientLayer(layer,new Set([shared]))
 assert.equal(root.children.length,0)
 assert.deepEqual(events,['one','two','unique','material'])
})
