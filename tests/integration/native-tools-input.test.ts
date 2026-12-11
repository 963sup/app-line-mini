import { test } from 'node:test'
import assert from 'node:assert/strict'
import { safeParse } from 'valibot'
import { nativeToolsInput } from '../../src/routes/functions/tools/native-input.ts'

test('legacy Tools transport rejects unrelated resource and action pairs', () => {
  const scope = { subject: 'user', ownerId: 'user', repositoryId: 'repository', id: 'item' }
  assert.equal(safeParse(nativeToolsInput, { ...scope, kind: 'task', action: 'complete' }).success, true)
  assert.equal(safeParse(nativeToolsInput, { ...scope, kind: 'announcement', action: 'complete' }).success, false)
  assert.equal(safeParse(nativeToolsInput, { ...scope, kind: 'event', action: 'approve', version: 1 }).success, false)
  assert.equal(safeParse(nativeToolsInput, { ...scope, kind: 'expense', action: 'delete' }).success, false)
  assert.equal(safeParse(nativeToolsInput, { ...scope, kind: 'task', action: 'delete' }).success, false)
  assert.equal(safeParse(nativeToolsInput, { ...scope, repositoryId: undefined, kind: 'task', action: 'delete' }).success, true)
})
