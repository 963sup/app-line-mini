import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as v from 'valibot'
import { contract as discussions } from '../../src/contexts/repository/contracts/operations/discussion/read-discussions.contract.ts'
import { contract as wiki } from '../../src/contexts/repository/contracts/operations/wiki/read-wiki.contract.ts'
import { contract as transfer } from '../../src/contexts/repository/contracts/operations/repository/transfer-repository.contract.ts'
import { contract as contracts } from '../../src/contexts/contract/contracts/operations/contract/read-contracts.contract.ts'
import { contract as registration } from '../../src/contexts/contract/contracts/operations/contract/write-contract.contract.ts'
import { contract as profile } from '../../src/contexts/account/contracts/operations/profile/user-profile.contract.ts'
import { contract as repository } from '../../src/contexts/repository/contracts/operations/repository/manage-repository.contract.ts'
import { contract as issue } from '../../src/contexts/repository/contracts/operations/issue/update-issue.contract.ts'
import { contract as group } from '../../src/contexts/interaction/contracts/operations/group-binding/manage-group-binding.contract.ts'
import { contract as runs } from '../../src/contexts/repository/contracts/operations/actions/read-action-runs.contract.ts'

test('non-Project named operations preserve the source intent and reject incomplete inputs', () => {
  const scope = { subject: 'actor', repositoryId: 'repository' }
  assert.equal(v.safeParse(discussions.actions.list.input, { ...scope, number: 1 }).success, false)
  assert.equal(v.safeParse(discussions.actions.read.input, { ...scope, number: 1 }).success, true)
  assert.equal(v.safeParse(wiki.input, { ...scope, version: 1 }).success, false)
  assert.equal(v.parse(wiki.actions.read.input, { ...scope, slug: ' Home ' }).slug, 'home')
  assert.equal(v.safeParse(transfer.input, { ...scope, sourceOwnerId: 'source' }).success, false)
  assert.equal(v.safeParse(contracts.actions.history.input, scope).success, false)
  const item = {
    name: 'Item',
    quantity: '1',
    unit: 'piece',
    priceMinor: '100',
    currency: 'TWD',
    delivery: 'Delivery',
    acceptance: 'Acceptance',
  }
  const draft = {
    ...item,
    repositoryId: 'repo',
    requestId: 'request',
    fileId: 'a'.repeat(64),
    revisionId: 'b'.repeat(64),
    title: 'Contract',
    partyA: 'A',
    partyB: 'B',
    terms: 'Terms',
  }
  assert.equal(v.safeParse(registration.actions.create.input, draft).success, true)
  assert.equal(v.safeParse(registration.actions.revise.input, draft).success, false)
  assert.equal(v.safeParse(profile.actions.delete.input, { action: 'delete' }).success, false)
  assert.equal(
    v.safeParse(profile.actions.delete.input, { action: 'delete', confirm: true }).success,
    true,
  )
  assert.equal(
    v.safeParse(repository.actions.rename.input, { action: 'rename', id: 'repo' }).success,
    false,
  )
  assert.equal(
    v.safeParse(repository.actions['set-address'].input, {
      action: 'set-address',
      id: 'repo',
      address: 'address',
      addressRadiusMeters: 10,
      addressCenter: '91, 0',
    }).success,
    false,
  )
  assert.equal(
    v.safeParse(repository.actions['set-address'].input, {
      action: 'set-address',
      id: 'repo',
      address: 'address',
      addressRadiusMeters: 10,
      addressCenter: '23.5, 120.5',
    }).success,
    true,
  )
})

test('resource addresses and non-Project bindings stay within their source operation', () => {
  const resource = { ownerId: 'owner', repositoryId: 'repo', issueNumber: '1' }
  const fields = { expectedVersion: 1, state: 'closed' }
  assert.equal(v.safeParse(issue.actions.reopen.input, { resource, body: fields }).success, false)
  assert.equal(
    v.safeParse(issue.input, { resource, body: { ...fields, repositoryId: 'other' } }).success,
    false,
  )
  assert.equal(
    v.safeParse(group.input, {
      action: 'inspect',
      resource: { kind: 'Project', id: 'project' },
    }).success,
    false,
  )
  assert.equal(
    v.safeParse(group.input, {
      action: 'inspect',
      resource: { kind: 'Repository', id: 'repo' },
    }).success,
    true,
  )
  assert.equal(
    v.safeParse(runs.input, {
      resource: { ownerId: 'owner', repositoryId: 'repo' },
      query: { repositoryId: 'other' },
    }).success,
    false,
  )
})
