import assert from 'node:assert/strict'
import test from 'node:test'
import {displayGrade} from '../src/cinema.js'
import {getMeshProfile} from '../src/photomesh.js'

test('presentation styling never recolors the analytical shade overlay',()=>{
 assert.equal(displayGrade('survey'),0)
 assert.equal(displayGrade('golden'),1)
 assert.equal(displayGrade('blueprint'),2)
 for(const mode of ['survey','golden','blueprint','unsupported','constructor']){
  assert.equal(displayGrade(mode,true),0)
 }
 assert.equal(displayGrade('unsupported'),0)
})
test('Ultra asks for more source detail without a new data layer',()=>{
 assert.ok(getMeshProfile('ultra').maximumScreenSpaceError<getMeshProfile('detail').maximumScreenSpaceError)
 assert.ok(getMeshProfile('detail').maximumScreenSpaceError<getMeshProfile('balanced').maximumScreenSpaceError)
 assert.strictEqual(getMeshProfile('unknown'),getMeshProfile('balanced'))
})
