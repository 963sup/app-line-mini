import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as v from 'valibot'
import { contract as ownership } from '../../src/contexts/account/contracts/operations/ownership/manage-owners.contract.ts'
import { contract as teams } from '../../src/contexts/account/contracts/operations/team/manage-teams.contract.ts'
import { contract as membership } from '../../src/contexts/iam/contracts/operations/membership/change-team-membership.contract.ts'
import { contract as labels } from '../../src/contexts/repository/contracts/operations/label/manage-labels.contract.ts'
import { contract as milestones } from '../../src/contexts/repository/contracts/operations/milestone/manage-milestones.contract.ts'
import { contract as discussions } from '../../src/contexts/repository/contracts/operations/discussion/manage-discussions.contract.ts'
import { contract as evidence } from '../../src/contexts/repository/contracts/operations/issue/manage-issue-evidence.contract.ts'
import { contract as relations } from '../../src/contexts/repository/contracts/operations/issue/manage-issue-relations.contract.ts'
import { contract as traces } from '../../src/contexts/contract/contracts/operations/issue-trace/manage-issue-traces.contract.ts'

const uuid = '11111111-1111-4111-8111-111111111111'
const organizationId = 'organization:' + uuid
const enterpriseId = 'enterprise:' + uuid
const scope = { subject: 'actor', repositoryId: 'repository' }

test('ownership creation has distinct organization and enterprise contracts', () => {
  const create = { action: 'create', accountId: organizationId, name: '  Name  ' }
  assert.equal(v.parse(ownership.actions.createOrganization.input, create).name, 'Name')
  assert.equal(v.safeParse(ownership.actions.createEnterprise.input, create).success, false)
  assert.equal(v.safeParse(ownership.input, { ...create, accountId: enterpriseId }).success, false)
  assert.equal(
    v.safeParse(ownership.input, { ...create, accountId: enterpriseId, organizationId }).success,
    true,
  )
  assert.equal(
    v.safeParse(ownership.actions.deleteOrganization.input, {
      action: 'delete',
      accountId: enterpriseId,
      expectedVersion: 1,
    }).success,
    false,
  )
})

test('named operation schemas reject missing intent-specific fields and invalid pairings', () => {
  const team = {
    accountId: organizationId,
    expectedVersion: 1,
    teamId: organizationId + '/' + uuid,
  }
  assert.equal(v.safeParse(teams.input, { ...team, action: 'create' }).success, false)
  assert.equal(v.safeParse(teams.input, { ...team, action: 'create', name: 'Team' }).success, true)
  assert.equal(v.safeParse(membership.input, { ...team, action: 'grant' }).success, false)
  assert.equal(
    v.safeParse(membership.input, { ...team, action: 'grant', userId: 'user' }).success,
    true,
  )
  assert.equal(
    v.safeParse(labels.input, { ...scope, id: uuid, action: 'delete', version: 1 }).success,
    true,
  )
  assert.equal(
    v.safeParse(labels.input, { ...scope, id: uuid, action: 'create', version: 1 }).success,
    false,
  )
  assert.equal(
    v.safeParse(milestones.input, { ...scope, id: uuid, action: 'assign', issueId: 'issue' })
      .success,
    false,
  )
  assert.equal(
    v.safeParse(discussions.input, { ...scope, discussionId: uuid, action: 'answer', version: 1 })
      .success,
    false,
  )
  assert.equal(
    v.safeParse(evidence.input, { ...scope, action: 'link', issueId: 'issue' }).success,
    false,
  )
  const relation = {
    ...scope,
    sourceId: 'issue',
    targetRepositoryId: 'repository',
    targetNumber: '1',
  }
  assert.equal(
    v.safeParse(relations.input, { ...relation, kind: 'blocks', action: 'reparent' }).success,
    false,
  )
  assert.equal(
    v.safeParse(relations.input, { ...relation, kind: 'blocks', action: 'link' }).success,
    true,
  )
  assert.equal(
    v.safeParse(traces.input, {
      ...scope,
      action: 'link',
      contractId: 'contract',
      itemId: 'item',
      issueNumber: '1',
    }).success,
    true,
  )
})
