import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canReadRepository,
  effectiveRepositoryPermission,
} from '../../../domain/authorization/repository-permission.ts'
import type { EffectiveRepositoryPermission } from '../../../domain/authorization/repository-permission.ts'

void test('只有當前有效角色提供完整庫讀權，摘要名單不能補回已撤銷的角色', () => {
  const ownerId = 'organization:a'
  const summary = { ownerId, visibility: { visible: true }, directReaders: ['guest'] }
  const account = { members: ['member'], directOwners: [] }
  const granted = { ...summary, directRoles: [{ uid: 'guest', role: 'read' as const }] }

  assert.equal(canReadRepository(summary, 'member', account), true)
  assert.equal(canReadRepository(granted, 'guest', account), true)
  assert.equal(canReadRepository(summary, 'guest', account), false)
  assert.equal(canReadRepository(summary, 'guest', account, summary.directReaders), false)
  assert.equal(canReadRepository({ ownerId }, 'guest', account, summary.directReaders), false)
})

void test('撤銷直接角色後只保留具名摘要讀權', () => {
  const repository = { ownerId: 'organization:a', directReaders: ['guest'] }
  const granted = effectiveRepositoryPermission(
    { ...repository, directRoles: [{ uid: 'guest', role: 'write' }] },
    'guest',
  )
  assert.equal(granted.canWrite, true)
  assert.equal(granted.summaryOnly, false)

  const revoked = effectiveRepositoryPermission(repository, 'guest')
  assert.equal(revoked.summaryOnly, true)
  assert.equal(revoked.canRead, false)
  assert.equal(revoked.canWrite, false)
  assert.deepEqual(revoked.sources, [])
})

void test('團隊世代改變後失去團隊角色，仍保留組織基礎讀權', () => {
  const ownerId = 'organization:a'
  const repository = {
    ownerId,
    teamReads: [{ id: 'ops', incarnation: 'v1', role: 'maintain' as const }],
  }
  const evaluate = (incarnation: string): EffectiveRepositoryPermission =>
    effectiveRepositoryPermission(repository, 'member', {
      members: ['member'],
      directOwners: [],
      repositoryBasePermission: 'read',
      teams: [{ id: 'ops', incarnation, ownerAccountId: ownerId, members: ['member'] }],
    })
  assert.equal(evaluate('v1').canMaintain, true)
  const current = evaluate('v2')
  assert.deepEqual(current.sources, [{ source: 'base', role: 'read' }])
  assert.equal(current.canRead, true)
  assert.equal(current.canTriage, false)
  assert.equal(current.canMaintain, false)
})

void test('封存保留直接 Write 角色與讀權，停用分流與寫入', () => {
  const repository = {
    ownerId: 'organization:a',
    directRoles: [{ uid: 'guest', role: 'write' as const }],
  }
  const active = effectiveRepositoryPermission(repository, 'guest')
  const archived = effectiveRepositoryPermission({ ...repository, archived: true }, 'guest')
  assert.equal(active.canTriage, true)
  assert.equal(active.canWrite, true)
  assert.equal(archived.role, 'write')
  assert.equal(archived.canRead, true)
  assert.equal(archived.canTriage, false)
  assert.equal(archived.canWrite, false)
})
