import { expect, test } from 'vitest'
import { effectiveRepositoryPermission } from '../../src/contexts/collaboration/repository/contracts/repository-permission.ts'
import { transferRepositoryOwnership } from '../../src/contexts/collaboration/repository/domain/repository/governance.ts'

const ownerId = 'organization:source'
const enterpriseId = 'enterprise:one'
const subject = 'reader'
const repository = {
  ownerGeneration: 0,
  accessVersion: 0,
  governanceVersion: 0,
  ownerId,
  archived: false,
  visibility: {
    kind: 'internal' as const,
    enterpriseId,
    affiliationVersion: 7,
    visible: false,
    version: 12,
  },
}
const organization = {
  id: ownerId,
  members: ['admin'],
  directOwners: ['admin'],
  enterpriseId,
  enterpriseAffiliationVersion: 7,
}
const qualified = { subject, enterprises: new Set([enterpriseId]) }

test('enterprise access grants only read to a qualified nonmember', () => {
  const access = effectiveRepositoryPermission(repository, subject, organization, qualified)
  expect(access.sources).toEqual([{ source: 'internal', role: 'read' }])
  expect(access).toMatchObject({
    role: 'read',
    organizationMember: false,
    canRead: true,
    canTriage: false,
    canWrite: false,
    canMaintain: false,
    canManageAccess: false,
  })
  const other = effectiveRepositoryPermission(repository, 'other', organization, qualified)
  expect(other.canRead).toBe(false)
})

test('base none removes the member grant without suppressing internal read', () => {
  const member = {
    ...organization,
    members: ['admin', subject],
    repositoryBasePermission: 'none' as const,
  }
  const baseOnly = effectiveRepositoryPermission(repository, subject, member)
  expect(baseOnly).toMatchObject({ organizationMember: true, sources: [], canRead: false })
  const access = effectiveRepositoryPermission(repository, subject, member, qualified)
  expect(access.sources).toEqual([{ source: 'internal', role: 'read' }])
  expect(access.canRead).toBe(true)
})

test('losing enterprise qualification drops only the internal source for the same subject', () => {
  const revoked = { subject, enterprises: new Set(['enterprise:other']) }
  const granted = { ...repository, directRoles: [{ uid: subject, role: 'write' as const }] }
  const before = effectiveRepositoryPermission(granted, subject, organization, qualified)
  expect(before.sources).toHaveLength(2)
  expect(before.sources).toContainEqual({ source: 'internal', role: 'read' })
  const after = effectiveRepositoryPermission(granted, subject, organization, revoked)
  expect(after.sources).toEqual([{ source: 'direct', role: 'write' }])
  expect(after.canWrite).toBe(true)
  const withoutGrant = effectiveRepositoryPermission(repository, subject, organization, revoked)
  expect(withoutGrant.canRead).toBe(false)
})

test('internal read requires the current owner and affiliation generation', () => {
  for (const facts of [
    undefined,
    { ...organization, id: 'organization:other' },
    { ...organization, enterpriseId: null },
    { ...organization, enterpriseId: 'enterprise:other' },
    { ...organization, enterpriseAffiliationVersion: 8 },
  ]) {
    const access = effectiveRepositoryPermission(repository, subject, facts, qualified)
    expect(access).toMatchObject({ sources: [], canRead: false })
  }
  const relinked = { ...organization, enterpriseAffiliationVersion: 8 }
  const refreshed = {
    ...repository,
    visibility: { ...repository.visibility, affiliationVersion: 8 },
  }
  expect(effectiveRepositoryPermission(refreshed, subject, relinked, qualified).canRead).toBe(true)
})

test('internal suppresses a public flag and transfer clears the visibility scope', () => {
  const published = { ...repository, visibility: { visible: true, version: 12 } }
  expect(effectiveRepositoryPermission(published, subject).publicSummary).toBe(true)
  const mixed = { ...repository, visibility: { ...repository.visibility, visible: true } }
  expect(effectiveRepositoryPermission(mixed, subject, organization, qualified).publicSummary).toBe(
    false,
  )
  const destinationOwnerId = 'organization:destination'
  const moved = transferRepositoryOwnership(repository, {
    sourceOwnerId: ownerId,
    destinationOwnerId,
  })
  expect(moved?.visibility).toEqual({ visible: false, version: 13 })
  if (!moved) throw new Error('expected transfer to succeed')
  const newOwner = { ...organization, id: destinationOwnerId }
  const access = effectiveRepositoryPermission(
    { ...repository, ...moved },
    subject,
    newOwner,
    qualified,
  )
  expect(access).toMatchObject({ canRead: false, publicSummary: false, sources: [] })
})
