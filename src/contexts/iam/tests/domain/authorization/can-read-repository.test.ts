import assert from 'node:assert/strict'
import test from 'node:test'
import { canReadRepository } from '../../../domain/authorization/can-read-repository.ts'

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
