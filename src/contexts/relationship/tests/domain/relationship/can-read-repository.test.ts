import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canReadRepository,
  effectiveRepositoryPermission,
  repositoryTeamIncarnations,
} from '../../../domain/relationship/permission.ts'
import { evaluateResourceOwnerAccess } from '../../../domain/relationship/access-owner.ts'

void test('只有當前有效角色提供完整庫讀權，摘要名單不能補回已撤銷的角色', () => {
  const ownerId = 'organization:a'
  const summary = { ownerId, visibility: { visible: true }, directReaders: ['guest'] }
  const account = { id: ownerId, members: ['member'], directOwners: [] }
  const granted = { ...summary, directRoles: [{ uid: 'guest', role: 'read' as const }] }

  assert.equal(canReadRepository(summary, 'member', account), true)
  assert.equal(canReadRepository(granted, 'guest', account), true)
  assert.equal(canReadRepository(summary, 'guest', account), false)
  assert.equal(canReadRepository(summary, 'guest', account, summary.directReaders), false)
  assert.equal(canReadRepository({ ownerId }, 'guest', account, summary.directReaders), false)
})

void test('foreign Account facts never grant owner, member, base or team access', () => {
  const ownerId = 'organization:target'
  const subject = 'member'
  const account = {
    id: 'organization:other',
    version: 3,
    members: [subject],
    directOwners: [subject],
    repositoryBasePermission: 'admin' as const,
    teams: [{ id: 't', ownerAccountId: ownerId, members: [subject], incarnation: 'v1' }],
  }
  const repository = {
    ownerId,
    teamReads: [{ id: 't', incarnation: 'v1', role: 'write' as const }],
  }
  const foreign = effectiveRepositoryPermission(repository, subject, account)
  assert.deepEqual(foreign.sources, [])
  assert.equal(foreign.owner, false)
  assert.equal(foreign.organizationMember, false)
  assert.equal(foreign.canRead, false)
  assert.equal(foreign.canManageAccess, false)
  assert.equal(evaluateResourceOwnerAccess(subject, ownerId, account), undefined)
  assert.equal(repositoryTeamIncarnations(ownerId, subject, account).size, 0)

  const direct = effectiveRepositoryPermission(
    { ...repository, directRoles: [{ uid: subject, role: 'read' }] },
    subject,
    account,
  )
  assert.equal(direct.role, 'read')
  assert.equal(direct.outsideCollaborator, true)
  assert.deepEqual(direct.sources, [{ source: 'direct', role: 'read' }])
  const summary = effectiveRepositoryPermission(
    { ...repository, directReaders: [subject] },
    subject,
    account,
  )
  assert.equal(summary.summaryOnly, true)
  assert.equal(summary.canRead, false)

  const current = { ...account, id: ownerId }
  assert.equal(effectiveRepositoryPermission(repository, subject, current).role, 'admin')
  assert.deepEqual(evaluateResourceOwnerAccess(subject, ownerId, current), {
    ownerId,
    ownerVersion: 3,
    canManage: true,
  })
})

void test('team grants inherit only complete, acyclic, same-owner ancestry with matching incarnation', () => {
  const ownerId = 'organization:target'
  const subject = 'member'
  const account = {
    id: ownerId,
    members: [subject],
    directOwners: [],
    repositoryBasePermission: 'none' as const,
    teams: [
      {
        id: 'child',
        ownerAccountId: ownerId,
        members: [subject],
        parentTeamId: 'parent',
        incarnation: 'c1',
      },
      { id: 'parent', ownerAccountId: ownerId, members: [], incarnation: 'p1' },
    ],
  }
  const repository = {
    ownerId,
    teamReads: [{ id: 'parent', incarnation: 'p1', role: 'write' as const }],
  }
  assert.equal(effectiveRepositoryPermission(repository, subject, account).role, 'write')
  assert.equal(repositoryTeamIncarnations(ownerId, subject, account, 'parent').size, 0)
  assert.equal(
    effectiveRepositoryPermission(
      {
        ...repository,
        teamReads: [{ id: 'parent', incarnation: 'old', role: 'write' }],
      },
      subject,
      account,
    ).canRead,
    false,
  )
  for (const parent of [
    { ...account.teams[1], parentTeamId: 'child' },
    { ...account.teams[1], parentTeamId: 'missing' },
    { ...account.teams[1], ownerAccountId: 'organization:other' },
  ]) {
    const broken = { ...account, teams: [account.teams[0], parent] }
    assert.deepEqual([...repositoryTeamIncarnations(ownerId, subject, broken)], [['child', 'c1']])
    assert.equal(effectiveRepositoryPermission(repository, subject, broken).canRead, false)
  }
})
