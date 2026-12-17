import assert from 'node:assert/strict'
import test from 'node:test'
import {
  changeFieldDefinition,
  defaultStatusField,
} from '../../domain/project-field/project-field.ts'

void test('最後一版可原樣重送，但不能再更新或退役', () => {
  const expectedVersion = Number.MAX_SAFE_INTEGER
  const current = { ...defaultStatusField(), version: expectedVersion }
  const update = {
    action: 'update',
    name: current.name,
    options: current.options,
    expectedVersion,
  } as const
  assert.equal(changeFieldDefinition(current, update), current)
  assert.equal(
    changeFieldDefinition(current, { ...update, expectedVersion: expectedVersion - 1 }),
    current,
  )
  assert.equal(changeFieldDefinition(current, { ...update, name: 'changed' }), undefined)
  assert.equal(changeFieldDefinition(current, { action: 'delete', expectedVersion }), undefined)
})
