import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as v from 'valibot'
import { contract as read } from '../../../contracts/operations/subscription/read-subscription.contract.ts'
import { contract as set } from '../../../contracts/operations/subscription/set-subscription.contract.ts'

const scope = { subject: 'owner', repositoryId: 'repository' }

void test('subscription operations require both a subject and a valid repository ID', () => {
  for (const input of [
    { repositoryId: scope.repositoryId },
    { subject: scope.subject },
    { ...scope, subject: '' },
    { ...scope, repositoryId: 'owner/repository' },
    { ...scope, repositoryId: 'r'.repeat(513) },
  ]) {
    assert.equal(v.safeParse(read.input, input).success, false)
    assert.equal(v.safeParse(set.input, { ...input, watching: true }).success, false)
  }
  assert.deepEqual(v.parse(read.input, scope), scope)
})

void test('setting a subscription requires an explicit boolean', () => {
  assert.equal(v.safeParse(set.input, scope).success, false)
  assert.equal(v.safeParse(set.input, { ...scope, watching: 'false' }).success, false)
  for (const watching of [true, false]) {
    const input = { ...scope, watching }
    assert.deepEqual(v.parse(set.input, input), input)
  }
})

void test('Watch modes preserve explicit scope and reject ambiguous or unsupported input', () => {
  for (const policy of [
    { mode: 'participating' },
    { mode: 'all' },
    { mode: 'custom', kinds: ['issue', 'pull'] },
  ])
    assert.ok(v.safeParse(set.input, { ...scope, policy }).success)
  for (const policy of [
    { mode: 'ignore' },
    { mode: 'custom', kinds: [] },
    { mode: 'custom', kinds: ['release'] },
  ])
    assert.equal(v.safeParse(set.input, { ...scope, policy }).success, false)
  assert.equal(
    v.safeParse(set.input, { ...scope, watching: true, policy: { mode: 'all' } }).success,
    false,
  )
})
