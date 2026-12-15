import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as v from 'valibot'
import { contract as directory } from '../../src/contexts/account/contracts/operations/directory/list-my-accounts.contract.ts'
import { contract as account } from '../../src/contexts/account/contracts/operations/directory/read-account.contract.ts'
import { contract as governance } from '../../src/contexts/account/contracts/operations/governance/read-governance.contract.ts'
import { contract as profile } from '../../src/contexts/account/contracts/operations/profile/read-public-profile.contract.ts'
import { contract as labels } from '../../src/contexts/repository/contracts/operations/label/read-labels.contract.ts'
import { contract as milestones } from '../../src/contexts/repository/contracts/operations/milestone/read-milestones.contract.ts'

void test('named queries preserve resource constraints and validate actual result shapes', () => {
  const owner = 'organization:11111111-1111-4111-8111-111111111111'
  const teamId = owner + '/22222222-2222-4222-8222-222222222222'
  const scope = { subject: 'actor', repositoryId: 'repository' }
  assert.equal(v.safeParse(directory.input, { teamId }).success, false)
  assert.equal(v.safeParse(directory.input, { accountId: owner, teamId }).success, true)
  assert.equal(
    v.safeParse(directory.output, { status: 'ok', accounts: [], teams: [] }).success,
    true,
  )
  assert.equal(v.safeParse(account.output, { status: 'ok' }).success, false)
  assert.equal(v.safeParse(governance.input, { subject: 'actor', accountId: owner }).success, true)
  assert.equal(
    v.safeParse(governance.output, { status: 'ok', kind: 'Enterprise', owners: [] }).success,
    false,
  )
  assert.equal(
    v.safeParse(profile.input, { subject: 'actor', profileId: 'user', tab: 'invalid' }).success,
    false,
  )
  assert.equal(
    v.safeParse(labels.input, { ...scope, target: { kind: 'project', id: 'target' } }).success,
    false,
  )
  assert.equal(v.safeParse(labels.output, { status: 'ok', labels: [] }).success, true)
  assert.equal(v.safeParse(milestones.output, { status: 'ok', milestones: [] }).success, true)
})
