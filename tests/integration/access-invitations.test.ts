import { changeTeamMembership } from '../../src/contexts/iam/contracts/application.ts'
import { firestoreOwnership } from '../../src/infrastructure/persistence/account/firestore/ownership.server.ts'
import { readAccountGovernance } from '../../src/bootstrap/dependencies/account/firestore/governance.server.ts'
import * as repositoryAccess from '../../src/bootstrap/operations/repository/invitation-access.server.ts'
import test from 'node:test'
import { safeParse } from 'valibot'
import { contract as manageInvitation } from '../../src/contexts/iam/contracts/operations/invitation/manage-invitation.contract.ts'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { firestoreTest } from '../support/firestore.ts'
import { firestoreInvitations } from '../../src/bootstrap/dependencies/iam/firestore/invitations.server.ts'
import { firestoreRepositories } from '../../src/bootstrap/dependencies/repository/firestore/repository.server.ts'

void test('邀請交易依 UID、目標與企業歸屬判定；收件、衝突、過期、重送及外部協作者重新分類', async (t) => {
  const db = firestoreTest(t),
    service = firestoreInvitations(db, repositoryAccess),
    repos = firestoreRepositories(db)
  const ownerId = 'organization:' + randomUUID(),
    enterpriseId = 'enterprise:' + randomUUID()
  const target = { ownerId, repositoryId: 'a' }
  const teamId = enterpriseId + '/staff'
  for (const uid of ['owner', 'guest', 'administrator'])
    await db.collection('users').doc(uid).set({ displayName: uid })
  await db
    .collection('accounts')
    .doc(ownerId)
    .set({
      version: 1,
      members: ['owner'],
      directOwners: ['owner'],
      enterpriseId,
      linkedTeams: [teamId],
    })
  await db
    .collection('accounts')
    .doc(enterpriseId)
    .set({
      version: 1,
      members: ['administrator', 'guest'],
      directOwners: ['administrator', 'former-admin'],
      teams: [{ id: teamId, name: 'Staff', ownerAccountId: enterpriseId, members: [] }],
    })
  const enterprise = await readAccountGovernance(db, 'administrator', enterpriseId)
  assert.equal(enterprise.status, 'ok')
  assert.equal(enterprise.kind, 'Enterprise')
  assert.deepEqual(enterprise.owners, ['administrator'])
  assert.equal(enterprise.organizations[0].canEnter, false)
  assert.equal(enterprise.organizations[0].canManage, false)
  assert.equal((await readAccountGovernance(db, 'former-admin', enterpriseId)).status, 'forbidden')
  assert.equal((await readAccountGovernance(db, 'administrator', ownerId)).status, 'forbidden')
  const affiliated = await readAccountGovernance(db, 'owner', ownerId)
  assert.equal(affiliated.status, 'ok')
  assert.deepEqual(affiliated.owners, ['administrator'])
  for (const id of ['a', 'b'])
    await db
      .collection('repositories')
      .doc(id)
      .set({ ownerId, name: id, nameKey: id, archived: false })
  const send = { action: 'send', uid: 'guest', target, attempt: randomUUID() } as const
  const list = async (actor: string, account: string) => {
    const res = await service.query(actor, { view: 'governance', target: { ownerId: account } })
    assert.equal(res.status, 'ok')
    return res
  }
  assert.equal((await service.command('guest', send)).status, 'forbidden')
  assert.equal(safeParse(manageInvitation.input, { ...send, previous: '' }).success, false)
  const orphan = { ...send, previous: randomUUID() }
  assert.equal((await service.command('owner', orphan)).status, 'conflict')
  assert.deepEqual((await list('owner', ownerId)).rows, [])
  assert.equal((await service.command('owner', send)).status, 'ok')
  assert.deepEqual(await repos.list(ownerId, 'guest'), [])
  const inbox = await service.query('guest', { view: 'inbox' })
  assert.equal(inbox.status, 'ok')
  const id = inbox.rows[0].id
  const accept = { action: 'accept', id, attempt: send.attempt } as const
  assert.equal((await service.command('owner', accept)).status, 'forbidden')
  const race = await Promise.all([
    service.command('guest', accept),
    service.command('owner', { ...accept, action: 'revoke' }),
  ])
  assert.deepEqual(race.map((r) => r.status).sort(), ['conflict', 'ok'])
  if (race[0].status === 'conflict') {
    const resend = { ...send, previous: send.attempt, attempt: randomUUID() }
    assert.equal((await service.command('owner', resend)).status, 'ok')
    assert.equal(
      (await service.command('guest', { ...accept, attempt: resend.attempt })).status,
      'ok',
    )
    assert.equal(
      (await service.command('guest', { ...accept, attempt: resend.attempt })).status,
      'ok',
    )
  } else assert.equal((await service.command('guest', accept)).status, 'ok')
  assert.equal((await repos.list(ownerId, 'guest')).length, 1)
  assert.equal(await repos.readableOwner('a', 'guest'), undefined)
  assert.equal(
    (
      await repos.namedAccess('owner', {
        ownerId,
        repositoryId: 'b',
        uid: 'guest',
        action: 'grant-direct',
        version: 0,
      })
    ).status,
    'ok',
  )
  assert.deepEqual((await list('administrator', enterpriseId)).outside, [])
  for (const repositoryId of ['a', 'b'])
    assert.equal(
      (
        await repos.namedAccess('owner', {
          ownerId,
          repositoryId,
          uid: 'guest',
          version: 1,
          action: 'set-role',
          role: 'read',
        })
      ).status,
      'ok',
    )
  assert.equal((await list('administrator', enterpriseId)).outside[0].sources.length, 2)
  assert.equal(
    (await service.query('administrator', { view: 'governance', target })).status,
    'forbidden',
  )
  // A linked enterprise team changes the classification, not the independent repository role.
  const store = firestoreOwnership(db)
  for (const [action, expectedVersion] of [
    ['grant', 1],
    ['revoke', 2],
  ] as const) {
    const result = await changeTeamMembership(
      'administrator',
      { action, accountId: enterpriseId, teamId, userId: 'guest', expectedVersion },
      store,
    )
    assert.equal(result.status, 'ok')
    const outside = action === 'revoke' ? ['guest'] : []
    assert.deepEqual(
      (await list('owner', ownerId)).outside.map(({ uid }) => uid),
      outside,
    )
    const inspection = await repos.namedAccess('owner', { ...target, action: 'inspect-direct' })
    assert.equal(inspection.status, 'ok')
    assert.deepEqual(inspection.outsideCollaborators, outside)
    assert.deepEqual(inspection.directRoles, [{ uid: 'guest', role: 'read' }])
    assert.equal(await repos.readableOwner('a', 'guest'), ownerId)
    assert.deepEqual((await store.read(ownerId))?.members, ['owner'])
  }
  const join = { ...send, target: { ownerId }, attempt: randomUUID() }
  await service.command('owner', join)
  const organizationInvite = (await list('owner', ownerId)).rows.find(
    (row) => row.invitation.attempt === join.attempt,
  )!
  await service.command('guest', {
    action: 'accept',
    id: organizationInvite.id,
    attempt: join.attempt,
  })
  assert.deepEqual((await list('owner', ownerId)).outside, [])
  const missing = {
    ...send,
    target: { ownerId, repositoryId: 'b' },
    uid: 'later',
    attempt: randomUUID(),
  }
  await service.command('owner', missing)
  const failed = (await list('owner', ownerId)).rows.find(
    (r) => r.invitation.attempt === missing.attempt,
  )!
  assert.equal(failed.invitation.reason, 'recipient-unregistered')
  await db.doc('users/later').set({ displayName: 'later' })
  const retry = { ...missing, previous: missing.attempt, attempt: randomUUID() }
  assert.equal((await service.command('owner', retry)).status, 'ok')
  assert.equal((await service.command('owner', retry)).status, 'ok')
  assert.equal(
    (await service.command('later', { action: 'accept', id: failed.id, attempt: missing.attempt }))
      .status,
    'conflict',
  )
  const resent = (await list('owner', ownerId)).rows.find((row) => row.id === failed.id)!
  assert.equal(resent.invitation.attempt, retry.attempt)
  assert.equal(resent.invitation.state, 'pending')
  await db.collection('accessInvitations').doc(failed.id).update({ expiresAt: 0 })
  assert.equal(
    (await service.command('later', { action: 'accept', id: failed.id, attempt: retry.attempt }))
      .status,
    'conflict',
  )
  const expired = (await list('owner', ownerId)).rows.find((r) => r.id === failed.id)!
  assert.equal(expired.invitation.state, 'expired')
  await db.collection('accounts').doc(ownerId).update({ enterpriseId: null })
  assert.deepEqual((await list('administrator', enterpriseId)).rows, [])
  const detached = await readAccountGovernance(db, 'owner', ownerId)
  assert.equal(detached.status, 'ok')
  assert.deepEqual(detached.owners, [])
})

void test('庫移回原 Owner、封存或發起人失去治理權均阻止舊邀請生效', async (t) => {
  const db = firestoreTest(t)
  const invitations = firestoreInvitations(db, repositoryAccess)
  const repositories = firestoreRepositories(db)
  const ownerId = 'organization:' + randomUUID()
  for (const uid of ['manager', 'recipient', 'destination'])
    await db.collection('users').doc(uid).set({ displayName: uid })
  await db
    .collection('accounts')
    .doc(ownerId)
    .set({ version: 1, members: ['manager'], directOwners: ['manager'] })
  for (const repositoryId of ['transfer', 'archive', 'role']) {
    const target = { ownerId, repositoryId }
    await db
      .collection('repositories')
      .doc(repositoryId)
      .set({ ownerId, name: repositoryId, nameKey: repositoryId, archived: false })
    const attempt = randomUUID()
    assert.equal(
      (await invitations.command('manager', { action: 'send', target, uid: 'recipient', attempt }))
        .status,
      'ok',
    )
    const inbox = await invitations.query('recipient', { view: 'inbox' })
    assert.equal(inbox.status, 'ok')
    const { id, targetName } = inbox.rows.find((row) => row.invitation.attempt === attempt)!
    assert.equal(targetName, repositoryId)
    if (repositoryId === 'transfer') {
      const move = {
        repositoryId,
        subject: 'manager',
        sourceOwnerId: ownerId,
        destinationOwnerId: 'destination',
        requestId: randomUUID(),
      }
      assert.equal(await repositories.transfer(move, 1, null), true)
      assert.equal(
        await repositories.transfer(
          {
            ...move,
            sourceOwnerId: 'destination',
            destinationOwnerId: ownerId,
            requestId: randomUUID(),
          },
          null,
          1,
        ),
        true,
      )
    } else if (repositoryId === 'archive') {
      assert.equal(await repositories.setArchived(ownerId, repositoryId, true, 1), true)
    } else {
      await db
        .collection('accounts')
        .doc(ownerId)
        .update({ directOwners: ['successor'], members: ['successor', 'manager'], version: 2 })
    }
    const stored = db.collection('accessInvitations').doc(id)
    const beforeRead = await stored.get()
    const pending = await invitations.query('recipient', { view: 'inbox' })
    assert.equal(pending.status, 'ok')
    assert.equal(pending.rows.find((row) => row.id === id)?.canAccept, false)
    assert.equal(pending.rows.find((row) => row.id === id)?.targetName, undefined)
    const afterRead = await stored.get()
    assert.equal(afterRead.get('state'), 'pending')
    assert.ok(beforeRead.updateTime!.isEqual(afterRead.updateTime!))
    assert.equal(
      (await invitations.command('recipient', { action: 'accept', attempt, id })).status,
      'conflict',
    )
    assert.deepEqual(await repositories.list(ownerId, 'recipient'), [])
    assert.equal(
      (await db.collection('accessInvitations').doc(id).get()).get('reason'),
      'authority-or-target-changed',
    )
  }
})

void test('分享連結只授予單庫摘要讀權，涵蓋預覽、撤銷、到期、並行核銷與重送', async (t) => {
  const db = firestoreTest(t)
  const service = firestoreInvitations(db, repositoryAccess)
  const ownerId = 'organization:' + randomUUID()
  const target = { ownerId, repositoryId: 'private' }
  for (const uid of ['manager', 'a', 'b']) await db.doc('users/' + uid).set({ displayName: uid })
  await db
    .doc('accounts/' + ownerId)
    .set({ version: 1, members: ['manager'], directOwners: ['manager'] })
  const repo = db.doc('repositories/private')
  await repo.set({ ownerId, name: '原始碼', archived: false })
  const issue = () =>
    ({
      action: 'create-link',
      token: randomBytes(32).toString('hex'),
      attempt: randomUUID(),
      target,
    }) as const
  const link = issue()
  assert.equal((await service.command('a', link)).status, 'forbidden')
  assert.equal((await service.command('manager', link)).status, 'ok')
  const preview = await service.command('a', { action: 'preview-link', token: link.token })
  assert.equal(preview.status, 'ok')
  assert.equal((await repo.get()).get('directReaders'), undefined)
  const redeem = { action: 'redeem-link', token: link.token } as const
  const results = await Promise.all(['a', 'b'].map((uid) => service.command(uid, redeem)))
  assert.deepEqual(results.map((r) => r.status).sort(), ['conflict', 'ok'])
  const winner = ['a', 'b'][results.findIndex((r) => r.status === 'ok')]
  assert.equal((await service.command(winner, redeem)).status, 'ok')
  assert.deepEqual((await repo.get()).get('directReaders'), [winner])
  const repos = firestoreRepositories(db)
  assert.equal(await repos.readableOwner(target.repositoryId, winner), undefined)
  const inspection = await repos.namedAccess('manager', { ...target, action: 'inspect-direct' })
  assert.equal(inspection.status, 'ok')
  assert.deepEqual(inspection.outsideCollaborators, [])
  assert.ok(!inspection.collaborators.includes(winner))
  assert.deepEqual((await db.doc('accounts/' + ownerId).get()).get('members'), ['manager'])
  for (const condition of ['revoke', 'expire', 'archive']) {
    const unused = issue()
    assert.equal((await service.command('manager', unused)).status, 'ok')
    const rows = await db
      .collection('accessInvitations')
      .where('attempt', '==', unused.attempt)
      .get()
    const row = rows.docs[0]
    assert.ok(!JSON.stringify([row.id, row.data()]).includes(unused.token))
    if (condition === 'revoke')
      assert.equal(
        (
          await service.command('manager', {
            action: 'revoke',
            id: row.id,
            attempt: unused.attempt,
          })
        ).status,
        'ok',
      )
    if (condition === 'expire') await row.ref.update({ expiresAt: 0 })
    if (condition === 'archive') await repo.update({ archived: true })
    assert.equal(
      (await service.command('a', { action: 'redeem-link', token: unused.token })).status,
      'conflict',
    )
  }
})

void test('個人庫邀請經接受才授予 Write，移除後不能以舊邀請重取權限', async (t) => {
  const db = firestoreTest(t)
  const service = firestoreInvitations(db, repositoryAccess)
  const repos = firestoreRepositories(db)
  const target = { ownerId: 'owner', repositoryId: 'personal' }
  for (const uid of ['owner', 'guest']) await db.doc('users/' + uid).set({ displayName: uid })
  await db.doc('repositories/personal').set({ ownerId: 'owner', name: 'Personal', archived: false })
  const send = {
    action: 'send',
    target,
    uid: 'guest',
    role: 'write',
    attempt: randomUUID(),
  } as const
  assert.equal((await service.command('owner', { ...send, role: 'admin' })).status, 'invalid')
  assert.equal((await service.command('owner', send)).status, 'ok')
  assert.equal(await repos.actorAccess('personal', 'guest'), undefined)
  const inbox = await service.query('guest', { view: 'inbox' })
  assert.equal(inbox.status, 'ok')
  assert.equal(inbox.rows[0].invitation.role, 'write')
  const accept = { action: 'accept', id: inbox.rows[0].id, attempt: send.attempt } as const
  assert.equal((await service.command('guest', accept)).status, 'ok')
  assert.equal((await repos.actorAccess('personal', 'guest'))?.canWrite, true)
  assert.equal(
    (
      await repos.namedAccess('owner', {
        ...target,
        action: 'set-role',
        uid: 'guest',
        role: null,
        version: 1,
      })
    ).status,
    'ok',
  )
  await service.command('guest', accept)
  assert.equal(await repos.actorAccess('personal', 'guest'), undefined)
})
