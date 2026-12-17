import assert from 'node:assert/strict'
import test from 'node:test'
import {
  affiliationChange,
  governanceCreationKind,
  membershipDirectory,
  permitsGovernancePatch,
  retainedTeams,
  teamAccessChanges,
} from '../../../domain/ownership/governed-account.ts'
import { governedAccountKind } from '../../../domain/relationship/governance-namespace.ts'
import { canEstablishEnterprise } from '../../../domain/organization/organization.ts'
import {
  changeOwnership,
  initialGovernance,
  preservesOwner,
} from '../../../domain/relationship/ownership.ts'

void test('直接 Owner 異動維持成員身分、移轉對象與最後 Owner 的語意', () => {
  const facts = { members: ['a', 'b', 'c'], directOwners: ['a', 'c'] }
  assert.equal(changeOwnership(facts, 'grant', 'a', 'unknown'), null)
  assert.deepEqual(changeOwnership(facts, 'grant', 'a', 'a'), facts)
  assert.deepEqual(changeOwnership(facts, 'transfer', 'a', 'b'), {
    members: facts.members,
    directOwners: ['c', 'b'],
  })
  assert.deepEqual(changeOwnership(facts, 'remove', 'a', 'c')?.directOwners, ['a'])
  const remaining = changeOwnership({ members: ['a'], directOwners: ['a'] }, 'remove', 'a', 'a')
  assert.ok(remaining)
  assert.equal(preservesOwner(remaining), false)
  assert.deepEqual(facts.directOwners, ['a', 'c'])
})

void test('移除成員一併撤銷直接指派，重新加入不會恢復過去的 Owner', () => {
  const before = { members: ['a', 'b'], directOwners: ['a', 'b'] }
  const revoked = changeOwnership(before, 'remove', 'a', 'b')
  assert.deepEqual(revoked, { members: ['a', 'b'], directOwners: ['a'] })
  const removed = changeOwnership(before, 'remove-member', 'a', 'b')
  assert.deepEqual(removed, { members: ['a'], directOwners: ['a'] })
  assert.deepEqual(changeOwnership(removed, 'add-member', 'a', 'b'), revoked)
  assert.deepEqual(before, { members: ['a', 'b'], directOwners: ['a', 'b'] })
})

void test('三種帳戶模型：User 不屬治理根，企業由獨立組織建立，組織專屬事實不寫入企業', () => {
  const enterpriseId = 'enterprise:example'
  const organizationId = 'organization:example'
  const shared = initialGovernance('owner', 'Name')
  assert.equal(preservesOwner(shared), true)
  assert.equal(governedAccountKind('user'), undefined)
  assert.equal(governedAccountKind('organization:'), undefined)
  assert.equal(governedAccountKind('organization:example/child'), undefined)
  assert.equal(governedAccountKind(enterpriseId), 'Enterprise')
  assert.equal(governanceCreationKind(enterpriseId), undefined)
  assert.equal(governanceCreationKind(enterpriseId, enterpriseId), undefined)
  assert.equal(governanceCreationKind(enterpriseId, organizationId), 'Enterprise')
  assert.equal(governanceCreationKind(organizationId, enterpriseId), undefined)
  assert.equal(governanceCreationKind(organizationId), 'Organization')
  const enterprise = { ...shared, kind: 'Enterprise', id: enterpriseId } as const
  const organization = { ...shared, kind: 'Organization', id: organizationId } as const
  assert.equal(canEstablishEnterprise(organization), true)
  assert.equal(canEstablishEnterprise({ ...organization, enterpriseId }), false)
  assert.equal(permitsGovernancePatch(enterprise, { name: 'renamed' }), true)
  for (const patch of [
    { enterpriseId },
    { enterpriseAffiliationVersion: 2 },
    { linkedTeams: [] },
    { repositoryBasePermission: 'none' },
  ]) {
    assert.equal(permitsGovernancePatch(enterprise, patch), false)
    assert.equal(permitsGovernancePatch(organization, patch), true)
  }
})

void test('撤銷後資格僅計入仍在名冊的直接 Owner', () => {
  const members = ['a', 'b', 'c']
  const users = [...members, 'former']
  for (let mask = 1; mask < 16; mask++) {
    const directOwners = users.filter((_, index) => mask & (1 << index))
    for (const user of users) {
      const next = changeOwnership({ members, directOwners }, 'remove', 'a', user)
      assert.ok(next)
      assert.equal(
        preservesOwner(next),
        members.some((id) => id !== user && directOwners.includes(id)),
      )
    }
  }
})

void test('繼承名冊不授予治理權，團隊撤權與企業歸附各按實際異動失效', () => {
  const team = { id: 'e/t', ownerAccountId: 'e', members: ['viewer'], name: 'team' }
  const enterprise = {
    kind: 'Enterprise' as const,
    id: 'e',
    version: 2,
    directOwners: [],
    members: ['viewer'],
    teams: [team],
  }
  const organization = {
    kind: 'Organization' as const,
    id: 'o',
    version: 5,
    directOwners: ['owner'],
    members: ['owner'],
    enterpriseId: 'e',
    linkedTeams: ['e/t'],
  }
  const membership = membershipDirectory('viewer', new Map([['e', enterprise]]), [organization])
  assert.equal(membership[1]?.viaEnterpriseTeam, true)
  assert.equal(membership[1]?.canCreateEnterprise, false)
  const teams = retainedTeams(enterprise, [])
  assert.ok(teams)
  assert.deepEqual(teamAccessChanges(enterprise, teams), {
    changed: ['e/t'],
    affected: new Set(['viewer']),
  })
  assert.deepEqual(teamAccessChanges(enterprise, [team]), { changed: [], affected: new Set() })
  assert.deepEqual(affiliationChange(organization, { enterpriseId: 'e' }), {})
  assert.deepEqual(affiliationChange(organization, { enterpriseId: null }), {
    enterpriseAffiliationVersion: 6,
  })
  assert.equal(
    membershipDirectory('viewer', new Map([['e', { ...enterprise, teams }]]), [organization])
      .length,
    1,
  )
})
