import assert from 'node:assert/strict'
import test from 'node:test'
import {
  governedAccountKind,
  governanceCreationKind,
  permitsGovernancePatch,
} from '../../../domain/ownership/governed-account.ts'
import { canEstablishEnterprise } from '../../../domain/organization/organization.ts'
import { initialGovernance } from '../../../domain/ownership/ownership.ts'
import { changeDirectOwners, preservesOwner } from '../../../domain/ownership/ownership.ts'

test('直接 Owner 異動維持成員身分、移轉對象與最後 Owner 的語意', () => {
  const facts = { members: ['a', 'b', 'c'], directOwners: ['a', 'c'] }
  assert.equal(changeDirectOwners(facts, 'grant', 'a', 'unknown'), null)
  assert.deepEqual(changeDirectOwners(facts, 'grant', 'a', 'a'), facts)
  assert.deepEqual(changeDirectOwners(facts, 'transfer', 'a', 'b'), {
    members: facts.members,
    directOwners: ['c', 'b'],
  })
  assert.deepEqual(changeDirectOwners(facts, 'remove', 'a', 'c')?.directOwners, ['a'])
  const remaining = changeDirectOwners({ members: ['a'], directOwners: ['a'] }, 'remove', 'a', 'a')
  assert.ok(remaining)
  assert.equal(preservesOwner(remaining), false)
  assert.deepEqual(facts.directOwners, ['a', 'c'])
})

test('三種帳戶模型：User 不屬治理根，企業由獨立組織建立，組織專屬事實不寫入企業', () => {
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
