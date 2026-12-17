import {
  joinInvitedAccount,
  readAccountOwnership,
} from '../../src/bootstrap/operations/account/collaboration.server.ts'
import { firestoreUnitOfWork } from '../../src/infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { ownershipInScope } from '../../src/infrastructure/persistence/iam/firestore/ownership.server.ts'
import { mayManageOwners } from '../../src/bootstrap/operations/iam/account-access.server.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { manageOwners } from '../../src/contexts/iam/application/commands/ownership/manage-owners.ts'
import { changeOwnerEligibility as eligibility } from '../../src/contexts/iam/application/commands/membership/change-owner-eligibility.ts'
import { ownershipServices } from '../../src/contexts/iam/application/services/ownership/ownership.ts'
import { accountOwnershipStore } from '../../src/bootstrap/operations/account/ownership/ownership-store.server.ts'
import { firestoreTest } from '../support/firestore.ts'

void test('保護所有權，並行帳戶與 IAM 操作維持有效 Owner', async (t) => {
  const db = firestoreTest(t)
  await Promise.all(['a', 'b'].map((id) => db.collection('users').doc(id).set({ displayName: id })))
  const first = accountOwnershipStore(db)
  const second = accountOwnershipStore(db)
  const known = (id: string) => Promise.try(() => ['a', 'b'].includes(id))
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
    const noChange = { accountId, userId: 'b', expectedVersion: 2 }
    assert.deepEqual(await manageOwners('a', { ...noChange, action: 'remove' }, left), {
      status: 'ok',
      version: 2,
    })
    assert.deepEqual(
      await eligibility('a', { ...noChange, action: 'revoke-owner' }, right.change),
      { status: 'ok', version: 2 },
    )
    assert.equal((await first.read(accountId))?.version, 2)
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

void test('Owner 移交原子更新治理名冊，競爭請求及非成員不得產生部分授權', async (t) => {
  const db = firestoreTest(t)
  const accountId = 'organization:' + crypto.randomUUID()
  await Promise.all(['a', 'b', 'c'].map((id) => db.doc('users/' + id).set({ displayName: id })))
  const store = accountOwnershipStore(db)
  const service = ownershipServices(
    store,
    mayManageOwners,
    async (id) => (await db.doc('users/' + id).get()).exists,
  )
  assert.equal((await service.create(accountId, 'a', 'Owners')).status, 'ok')
  assert.equal(
    (
      await eligibility(
        'a',
        { action: 'add-member', accountId, userId: 'b', expectedVersion: 1 },
        service.change,
      )
    ).status,
    'ok',
  )
  const intent = { action: 'transfer', accountId, userId: 'b', expectedVersion: 2 } as const
  const before = await store.read(accountId)
  assert.equal((await manageOwners('a', { ...intent, userId: 'c' }, service)).status, 'invalid')
  assert.deepEqual(await store.read(accountId), before)
  const results = await Promise.all([
    manageOwners('a', intent, service),
    manageOwners('a', intent, service),
  ])
  assert.equal(results.filter((r) => r.status === 'ok').length, 1)
  assert.deepEqual((await store.read(accountId))?.directOwners, ['b'])
  assert.deepEqual((await store.read(accountId))?.members, ['a', 'b'])
  assert.equal((await store.read(accountId))?.version, 3)
  assert.equal(
    (await manageOwners('a', { ...intent, expectedVersion: 3 }, service)).status,
    'forbidden',
  )
  assert.deepEqual((await store.read(accountId))?.directOwners, ['b'])
})

void test('治理帳戶模型區分 User、Enterprise、Organization，禁止錯置事實且不新增持久化種類欄位', async (t) => {
  const db = firestoreTest(t)
  await db.doc('users/owner').set({ displayName: 'Owner' })
  const store = accountOwnershipStore(db)
  const enterprise = 'enterprise:' + crypto.randomUUID()
  const organization = 'organization:' + crypto.randomUUID()
  assert.equal(await store.create('owner', 'owner'), false)
  assert.equal(await store.create(enterprise, 'owner'), false)
  assert.equal(await store.read('owner'), undefined)
  assert.equal(await store.create(organization, 'owner', 'Organization'), true)
  const initial = await store.read(organization)
  assert.equal(initial?.kind, 'Organization')
  assert.equal(initial.id, organization)
  assert.equal(initial.enterpriseId, undefined)
  assert.equal(
    await store.createEnterprise(enterprise, 'owner', 'Enterprise', organization, 1),
    true,
  )
  const root = await store.read(enterprise)
  const child = await store.read(organization)
  assert.equal(root?.kind, 'Enterprise')
  assert.equal(root.id, enterprise)
  assert.equal(root.enterpriseId, undefined)
  assert.equal(child?.enterpriseId, enterprise)
  assert.equal(child.enterpriseAffiliationVersion, 2)
  assert.equal(child.version, 2)
  const before = (await db.doc('accounts/' + enterprise).get()).data()
  assert.deepEqual(before, {
    version: 1,
    name: 'Enterprise',
    members: ['owner'],
    directOwners: ['owner'],
  })
  for (const patch of [
    { enterpriseId: enterprise },
    { linkedTeams: [] },
    { repositoryBasePermission: 'none' as const },
  ])
    assert.equal(await store.save(enterprise, 1, patch), false)
  assert.deepEqual((await db.doc('accounts/' + enterprise).get()).data(), before)
  assert.equal(await store.save(organization, 2, { repositoryBasePermission: 'none' }), true)
  assert.equal((await store.read(organization))?.enterpriseAffiliationVersion, 2)
  await db.doc('users/member').set({ displayName: 'Member' })
  const service = ownershipServices(
    store,
    mayManageOwners,
    async (id) => (await db.doc('users/' + id).get()).exists,
  )
  assert.equal(
    (
      await eligibility(
        'owner',
        { action: 'add-member', accountId: organization, userId: 'member', expectedVersion: 3 },
        service.change,
      )
    ).status,
    'ok',
  )
  const persisted = (await db.doc('accounts/' + organization).get()).data()
  assert.deepEqual(persisted, {
    version: 4,
    name: 'Organization',
    members: ['owner', 'member'],
    directOwners: ['owner'],
    enterpriseId: enterprise,
    enterpriseAffiliationVersion: 2,
    repositoryBasePermission: 'none',
  })
  const accounts = await store.memberships('owner')
  assert.equal(accounts.find((row) => row.id === enterprise)?.kind, 'Enterprise')
  assert.equal(accounts.find((row) => row.id === organization)?.kind, 'Organization')
})

void test('邀請加入在同一交易提交成員與權限通知，回滾後舊範圍不得重用', async (t) => {
  const db = firestoreTest(t)
  const id = 'organization:' + crypto.randomUUID()
  const store = accountOwnershipStore(db)
  await Promise.all(
    ['owner', 'member'].map((uid) => db.collection('users').doc(uid).set({ displayName: uid })),
  )
  assert.equal(await store.create(id, 'owner'), true)
  const uow = firestoreUnitOfWork(db)
  const notice = db.collection('workspaceAccessChanges').doc('member')
  let expired!: ReturnType<typeof ownershipInScope>
  await assert.rejects(
    uow.run(async (scope) => {
      expired = ownershipInScope(scope)
      assert.deepEqual((await readAccountOwnership(id, scope))?.members, ['owner'])
      assert.equal(await joinInvitedAccount(scope, id, 'member', 1), true)
      throw new Error('拒絕整次嘗試')
    }),
    /拒絕整次嘗試/,
  )
  assert.throws(() => expired.read(id), /交易範圍已結束/)
  assert.deepEqual((await store.read(id))?.members, ['owner'])
  assert.equal((await notice.get()).exists, false)
  const join = () => uow.run((scope) => joinInvitedAccount(scope, id, 'member', 1))
  assert.equal(await join(), true)
  assert.equal(await join(), false)
  assert.deepEqual((await store.read(id))?.members, ['owner', 'member'])
  assert.equal((await notice.get()).exists, true)
})
