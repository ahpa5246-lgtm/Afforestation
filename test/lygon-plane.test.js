import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildPlaneGeometry,isPlaneSpecimen,planeTreeId} from '../src/lygon-plane.js'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'

test('one municipal London plane is the specimen and remains anchored to its record',()=>{
 const snapshot=JSON.parse(gunzipSync(readFileSync(new URL('../data/carlton.json.gz',import.meta.url))))
 const specimens=snapshot.trees.filter(isPlaneSpecimen)
 assert.equal(planeTreeId,'1023114')
 assert.equal(specimens.length,1)
 assert.deepEqual(specimens[0].p,[55.89,.59])
 assert.equal(specimens[0].species,'Platanus x acerifolia')
 assert.equal(isPlaneSpecimen({...specimens[0],species:'Ulmus procera'}),false)
})

test('the skeleton and foliage are separate bounded meshes with real branches',()=>{
 const {wood,leaf,branches,leaves}=buildPlaneGeometry()
 assert.ok(branches>=36&&branches<=200)
 assert.ok(leaves>=400&&leaves<2000)
 assert.ok(wood.index.count>800&&leaf.attributes.position.count>3000)
 assert.ok(wood.attributes.position.array.every(Number.isFinite))
 assert.ok(leaf.attributes.position.array.every(Number.isFinite))
 assert.ok(wood.boundingBox.min.y>=-.25)
 assert.ok(leaf.boundingBox.min.y>=1.5)
 assert.ok(leaf.boundingBox.max.y<12)
 assert.ok(leaf.attributes.color)
})
