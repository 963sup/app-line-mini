import { test } from 'node:test'
import assert from 'node:assert/strict'
import { safeParse } from 'valibot'
import { nativeToolsInput } from '../../src/routes/functions/tools/native-input.ts'

void test('legacy Tools transport rejects unrelated non-Project resource and action pairs', () => {
  const scope = { subject: 'user', ownerId: 'user', repositoryId: 'repository', id: 'item' }
  assert.equal(
    safeParse(nativeToolsInput, { ...scope, kind: 'announcement', action: 'complete' }).success,
    false,
  )
  assert.equal(
    safeParse(nativeToolsInput, { ...scope, kind: 'event', action: 'approve', version: 1 }).success,
    false,
  )
  assert.equal(
    safeParse(nativeToolsInput, { ...scope, kind: 'expense', action: 'delete' }).success,
    false,
  )
})

void test('retired calendar kinds cannot enter the native Tools dispatcher', () => {
  const scope = { subject: 'user', ownerId: 'user', repositoryId: 'repository' }
  for (const kind of ['event', 'reminder', 'task', 'announcement', 'expense']) {
    assert.equal(
      safeParse(nativeToolsInput, { ...scope, kind, action: 'list' }).success,
      ['task', 'announcement', 'expense'].includes(kind),
      kind,
    )
  }
})
