import assert from 'node:assert/strict'
import test from 'node:test'
import {
  matchesExpectedSubject,
  matchesRequiredSubject,
} from '../../src/core/authorization/expected-subject.ts'
import { isSupersededVersion } from '../../src/core/event/fact.ts'
import { operationOutputFor } from '../../src/core/operation/contract.ts'
import { resourceRefKey, sameResourceRef } from '../../src/core/resource/ref.ts'

test('an optional request subject is checked against the authenticated subject', () => {
  assert.equal(matchesExpectedSubject('actor', undefined), true)
  assert.equal(matchesExpectedSubject('actor', 'actor'), true)
  assert.equal(matchesExpectedSubject('actor', 'other'), false)
  assert.equal(matchesExpectedSubject('actor', ''), false)
})

test('an applied version supersedes duplicate and older facts', () => {
  assert.equal(isSupersededVersion(2, 1), true)
  assert.equal(isSupersededVersion(2, 2), true)
  assert.equal(isSupersededVersion(2, 3), false)
})

test('a required request subject rejects missing values', () => {
  assert.equal(matchesRequiredSubject('actor', 'actor'), true)
  assert.equal(matchesRequiredSubject('actor', undefined), false)
  assert.equal(matchesRequiredSubject('actor', 'other'), false)
})

test('resource keys preserve stored scope encoding and distinguish kind and ID', () => {
  const scope = { kind: 'Repository', id: 'repo' }
  assert.equal(resourceRefKey(scope), '["Repository","repo"]')
  assert.equal(sameResourceRef(scope, { kind: 'Repository', id: 'repo' }), true)
  assert.equal(sameResourceRef(scope, { kind: 'Project', id: 'repo' }), false)
  assert.notEqual(
    resourceRefKey({ kind: 'a:b', id: 'c' }),
    resourceRefKey({ kind: 'a', id: 'b:c' }),
  )
})

test('operation output is selected from the original validated intent', () => {
  const added = { '~standard': { version: 1 as const, validate: () => ({ value: 'added' }) } }
  const removed = { '~standard': { version: 1 as const, validate: () => ({ value: 'removed' }) } }
  assert.equal(operationOutputFor({ output: added }, { action: 'add' }), added)
  const dispatch = {
    outputFor: (input: { action: 'add' | 'remove' }) => (input.action === 'add' ? added : removed),
  }
  assert.equal(operationOutputFor(dispatch, { action: 'add' }), added)
  assert.equal(operationOutputFor(dispatch, { action: 'remove' }), removed)
})
