import { mayManageOwners } from '../../src/bootstrap/operations/iam/account-access.server.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { manageOwners } from '../../src/contexts/account/application/commands/ownership/manage-owners.ts'
import { changeOwnerEligibility as eligibility } from '../../src/contexts/iam/application/commands/membership/change-owner-eligibility.ts'
import { ownershipServices } from '../../src/contexts/account/application/services/ownership/ownership.ts'
import { accountOwnershipStore } from '../../src/bootstrap/operations/account/ownership/ownership-store.server.ts'
import { firestoreTest } from '../support/firestore.ts'

test('保護所有權，並行帳戶與 IAM 操作維持有效 Owner', async (t) => {
  const db = firestoreTest(t)
  await Promise.all(['a', 'b'].map((id) => db.collection('users').doc(id).set({ displayName: id })))
  const first = accountOwnershipStore(db)
  const second = accountOwnershipStore(db)
  const known = async (id: string) => ['a', 'b'].includes(id)
  const left = ownershipServices(first, mayManageOwners, known)
  const right = ownershipServices(second, mayManageOwners, known)
  for (const kind of ['enterprise', 'organization']) {
    let accountId = kind + ':' + crypto.randomUUID()
    const organizationId = kind === 'enterprise' ? 'organization:' + crypto.randomUUID() : undefined
    if (organizationId) {
      assert.equal((await left.create(accountId, 'a')).status, 'invalid')
      await left.create(organizationId, 'a')
      assert.equal(
        (await right.create(accountId, 'b', undefined, organizationId)).status,
        'forbidden',
      )
      const competing = 'enterprise:' + crypto.randomUUID()
      const attempts = await Promise.all([
        left.create(accountId, 'a', '測試帳戶', organizationId),
        right.create(competing, 'a', '測試帳戶', organizationId),
      ])
      assert.deepEqual(attempts.map((result) => result.status).sort(), ['conflict', 'ok'])
      const winner = attempts[0].status === 'ok' ? accountId : competing
      assert.equal((await first.read(organizationId))?.enterpriseId, winner)
      assert.equal(await first.read(winner === accountId ? competing : accountId), undefined)
      accountId = winner
    } else {
      assert.equal(
        (await manageOwners('a', { action: 'create', accountId, name: '測試帳戶' }, left)).status,
        'ok',
      )
      assert.equal((await left.create(accountId, 'b')).status, 'conflict')
    }
    assert.equal((await right.inspect(accountId, 'b')).status, 'forbidden')
    const add = (userId: string) =>
      eligibility('a', { action: 'add-member', userId, expectedVersion: 1, accountId }, left.change)
    assert.equal((await add('unknown')).status, 'invalid')
    assert.ok(!(await first.memberships('b')).some((row) => row.id === accountId))
    assert.equal((await add('b')).status, 'ok')
    assert.equal(
      (await first.memberships('b')).find((row) => row.id === accountId)?.name,
      '測試帳戶',
    )
    assert.equal((await right.inspect(accountId, 'b')).status, 'forbidden')
    assert.equal(
      (
        await manageOwners(
          'a',
          { action: 'grant', userId: 'b', expectedVersion: 2, accountId },
          left,
        )
      ).status,
      'ok',
    )
    const results = await Promise.all([
      manageOwners('a', { action: 'remove', userId: 'a', expectedVersion: 3, accountId }, left),
      eligibility(
        'b',
        { action: 'remove-member', userId: 'b', expectedVersion: 3, accountId },
        right.change,
      ),
    ])
    assert.deepEqual(results.map((r) => r.status).sort(), ['conflict', 'ok'])
    const remaining = results[0].status === 'ok' ? 'b' : 'a'
    for (const action of ['remove-member', 'revoke-owner'] as const)
      assert.equal(
        (
          await eligibility(
            remaining,
            { action, userId: remaining, expectedVersion: 4, accountId },
            right.change,
          )
        ).status,
        'last-owner',
      )
    assert.equal((await first.read(accountId))?.version, 4)
  }
})
