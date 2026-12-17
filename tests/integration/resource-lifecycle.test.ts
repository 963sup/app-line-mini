import { createRepository } from '../../src/contexts/repository/domain/repository/repository.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { randomBytes } from 'node:crypto'
import { ownershipServices } from '../../src/contexts/iam/application/services/ownership/ownership.ts'
import { manageTeams as manageTeam } from '../../src/contexts/iam/application/commands/team/manage-teams.ts'
import { mayManageOwners } from '../../src/bootstrap/operations/iam/account-access.server.ts'
import { accountOwnershipStore } from '../../src/bootstrap/operations/account/ownership/ownership-store.server.ts'
import { firestoreRepositories } from '../../src/bootstrap/dependencies/repository/firestore/repository.server.ts'
import { firestoreProjects } from '../../src/bootstrap/dependencies/project/firestore/project.server.ts'
import {
  renameFirestoreProfile,
  stageFirestoreProfileRemoval,
} from '../../src/bootstrap/dependencies/account/firestore/profile.server.ts'
import { changeUserProfile } from '../../src/bootstrap/operations/account/profile/user-profile.server.ts'
import { removeFirestoreProfile } from '../../src/bootstrap/operations/account/identity-deletion.server.ts'
import { identityDeletions } from '../../src/infrastructure/persistence/iam/firestore/identity-deletions.server.ts'
import { deliverIdentityDeletion } from '../../src/contexts/iam/application/commands/identity/delete-firebase-identity.ts'
import {
  deleteFirebaseUser,
  isFirebaseUserEnabled,
} from '../../src/infrastructure/integrations/firebase-admin/auth/identity.server.ts'
import { adminFirestore } from '../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../src/infrastructure/integrations/firebase-admin/firestore/transaction-scope.server.ts'
import type { TransactionScope } from '../../src/core/transaction/scope.ts'
import { prepareRepositorySubscriptionRemoval } from '../../src/bootstrap/operations/repository/remove-repository-subscriptions.server.ts'
import { prepareRepositoryAccountRemoval } from '../../src/bootstrap/operations/repository/collaboration.server.ts'
import { prepareThreadRemoval } from '../../src/bootstrap/operations/repository/remove-assignment-notices.server.ts'
import { lineIdentity } from '../../src/bootstrap/operations/account/line-identity.server.ts'
import {
  firebaseSessionPrincipal,
  manageFirebaseSession,
} from '../../src/bootstrap/operations/account/identity/firebase-session.server.ts'
import { emulatorIdToken } from '../support/firebase-auth.ts'
import { firestoreTest } from '../support/firestore.ts'

const { registerVerifiedLineIdentity, tokenForRegisteredLineUser, verifiedFirebaseUid } =
  lineIdentity

void test('帳戶刪除提交後可重啟、重試失敗的 Auth 清理，舊憑證立即失效', async () => {
  const db = adminFirestore()
  const channel = 'identity-deletion-recovery'
  const subject = 'U' + randomBytes(16).toString('hex')
  const uid = await registerVerifiedLineIdentity(channel, subject)
  const token = await tokenForRegisteredLineUser(channel, subject)
  assert.ok(token)
  const { idToken } = await emulatorIdToken(token)
  const session = await manageFirebaseSession(
    new Request('https://fixture.test/api/firebase-session', {
      method: 'POST',
      headers: { origin: 'https://fixture.test' },
      body: JSON.stringify({ idToken }),
    }),
  )
  assert.equal(session.status, 204)
  const request = new Request('https://fixture.test', {
    headers: { cookie: session.headers.getSetCookie()[0].split(';')[0] },
  })
  assert.equal(await firebaseSessionPrincipal(request), uid)

  // Stop after the Firestore commit, before the first process can contact Auth.
  assert.deepEqual(
    (
      await Promise.all([stageFirestoreProfileRemoval(uid), stageFirestoreProfileRemoval(uid)])
    ).sort((left, right) => Number(left) - Number(right)),
    [false, true],
  )
  assert.equal(await isFirebaseUserEnabled(uid), true)
  assert.equal(await firebaseSessionPrincipal(request), undefined)
  assert.equal(await verifiedFirebaseUid(idToken), undefined)
  assert.equal(await tokenForRegisteredLineUser(channel, subject), undefined)
  let now = Date.now() + 1000
  const restarted = identityDeletions(db, () => now)
  assert.ok((await restarted.due()).includes(uid))
  const unavailable = new Error('injected Auth outage')
  const failed = await deliverIdentityDeletion(uid, {
    ...restarted,
    deleteIdentity() {
      return Promise.reject(unavailable)
    },
  })
  assert.deepEqual(failed, { status: 'retry', error: unavailable })
  assert.ok(!(await restarted.due()).includes(uid))

  // Crash after claiming and after Auth returns, before acknowledging the job.
  now += 60_001
  const expiredAttempt = await restarted.claim(uid)
  assert.ok(expiredAttempt)
  await deleteFirebaseUser(uid)
  const replacement = await registerVerifiedLineIdentity(channel, subject)
  assert.notEqual(replacement, uid)
  now += 5 * 60_000 + 1
  const recovered = identityDeletions(db, () => now)
  let calls = 0
  const delivery = {
    ...recovered,
    async deleteIdentity(target: string) {
      calls++
      await recovered.complete(target, expiredAttempt)
      await deleteFirebaseUser(target)
    },
  }
  const attempts = await Promise.all([
    deliverIdentityDeletion(uid, delivery),
    deliverIdentityDeletion(uid, delivery),
  ])
  assert.deepEqual(
    attempts.map(({ status }) => status).sort((left, right) => left.localeCompare(right)),
    ['complete', 'idle'],
  )
  assert.equal(calls, 1)
  assert.deepEqual(await deliverIdentityDeletion(uid, delivery), { status: 'idle' })
  assert.equal(await isFirebaseUserEnabled(uid), false)
  assert.equal(await isFirebaseUserEnabled(replacement), true)
  assert.equal(await removeFirestoreProfile(replacement), true)
})

void test('跨域通知清理與來源寫入一起提交或回滾，交易範圍在提交後失效', async (t) => {
  const db = firestoreTest(t)
  const profile = db.doc('users/member')
  const star = db.doc('repositoryStars/member')
  const issue = db.doc('issues/assigned')
  const repo = db.doc('repositories/repo')
  const notice = db.doc('notificationThreads/assignment')
  const receipt = db.doc('notificationThreads/announcement')
  const watch = db.doc('repositorySubscriptions/a')
  const reminder = db.doc('sourceReminderSubscriptions/a')
  const other = db.doc('sourceReminderSubscriptions/b')
  await Promise.all([
    profile.set({ displayName: 'member' }),
    star.set({ subject: 'member', repositoryId: 'repo' }),
    issue.set({ assigneeId: 'member', version: 1 }),
    repo.set({ ownerId: 'owner', directReaders: ['member', 'other'], accessVersion: 1 }),
    notice.set({ recipientId: 'member', read: true, subscribed: true }),
    receipt.set({ recipientId: 'member', readVersion: 3 }),
    watch.set({ subject: 'member', repositoryId: 'repo' }),
    reminder.set({ recipientId: 'member', target: { projectId: 'p' } }),
    other.set({ recipientId: 'other', target: { projectId: 'p' } }),
  ])
  const failure = new Error('rollback')
  let previous: TransactionScope | undefined
  let previousPlan: { apply: () => void } | undefined
  let previousRemoval: (() => void) | undefined
  const remove = (rollback: boolean) =>
    db.runTransaction((transaction) =>
      withFirestoreTransactionScope(db, transaction, async (scope) => {
        if (previous) {
          const expired = previous
          await assert.rejects(prepareThreadRemoval(expired, 'member'), /交易範圍已結束/)
          await assert.rejects(prepareRepositoryAccountRemoval(expired, 'member'), /交易範圍已結束/)
          assert.ok(previousPlan)
          assert.throws(previousPlan.apply, /交易範圍已結束/)
          assert.ok(previousRemoval)
          assert.throws(previousRemoval, /交易範圍已結束/)
        }
        previous = scope
        const removeThreads = await prepareThreadRemoval(scope, 'member')
        previousPlan = await prepareRepositoryAccountRemoval(scope, 'member')
        assert.ok(previousPlan)
        previousRemoval = removeThreads
        transaction.delete(profile)
        removeThreads()
        previousPlan.apply()
        if (rollback) throw failure
      }),
    )
  await assert.rejects(remove(true), (error) => error === failure)
  assert.equal((await profile.get()).exists, true)
  for (const ref of [star, notice, receipt, watch, reminder, other])
    assert.equal((await ref.get()).exists, true)
  assert.equal((await issue.get()).get('assigneeId'), 'member')
  assert.deepEqual((await repo.get()).get('directReaders'), ['member', 'other'])
  await remove(false)
  assert.deepEqual((await issue.get()).data(), { assigneeId: null, version: 2 })
  assert.deepEqual((await repo.get()).get('directReaders'), ['other'])
  assert.equal((await repo.get()).get('accessVersion'), 2)
  assert.ok(previousPlan)
  assert.throws(previousPlan.apply, /交易範圍已結束/)
  assert.equal((await profile.get()).exists, false)
  for (const ref of [star, notice, receipt, watch, reminder])
    assert.equal((await ref.get()).exists, false)
  assert.equal((await other.get()).exists, true)
  assert.ok(previous)
  const expired = previous
  await assert.rejects(prepareThreadRemoval(expired, 'member'), /交易範圍已結束/)
  assert.ok(previousRemoval)
  assert.throws(previousRemoval, /交易範圍已結束/)
})

void test('LINE registration and workspace resource writes preserve identity and dependencies', async () => {
  const db = adminFirestore()
  const accounts = accountOwnershipStore(db)
  const repos = firestoreRepositories(db)
  const projects = firestoreProjects(db)
  const channel = 'resource-lifecycle'
  const subject = 'U' + randomBytes(16).toString('hex')
  const register = () => registerVerifiedLineIdentity(channel, subject)
  const [userId, repeatedId] = await Promise.all([register(), register()])
  assert.equal(repeatedId, userId)
  const customToken = await tokenForRegisteredLineUser(channel, subject)
  assert.ok(customToken)
  const { idToken } = await emulatorIdToken(customToken)
  const origin = 'https://fixture.test'
  const login = () =>
    manageFirebaseSession(
      new Request(origin, {
        method: 'POST',
        headers: { origin },
        body: JSON.stringify({ idToken }),
      }),
    )
  const result = await login()
  assert.equal(result.status, 204)
  const headers = { cookie: result.headers.getSetCookie()[0].split(';')[0] }
  assert.equal(await firebaseSessionPrincipal(new Request(origin, { headers })), userId)
  assert.ok(await renameFirestoreProfile(userId, '新名稱'))
  assert.equal(decodeURIComponent((await login()).headers.get('x-account-display-name')!), '新名稱')
  const actor = { subject: userId }
  const profile = db.doc('users/' + userId)
  const status = {
    action: 'set-status',
    expectedSubject: userId,
    message: 'Working',
    emoji: '',
    busy: true,
    organizationId: null,
    expiration: 'never',
  } as const
  assert.equal(
    (await changeUserProfile(actor, { ...status, expectedSubject: 'other' })).status,
    'forbidden',
  )
  assert.equal((await profile.get()).get('profileStatus'), undefined)
  assert.equal((await changeUserProfile(actor, status)).status, 'ok')
  assert.deepEqual((await profile.get()).get('profileStatus'), {
    message: 'Working',
    emoji: '',
    busy: true,
    organizationId: null,
    expiresAt: null,
  })
  assert.equal(
    (await changeUserProfile(actor, { action: 'clear-status', expectedSubject: 'other' })).status,
    'forbidden',
  )
  assert.equal((await profile.get()).get('profileStatus').message, 'Working')
  assert.equal(
    (await changeUserProfile(actor, { action: 'clear-status', expectedSubject: userId })).status,
    'ok',
  )
  assert.equal((await profile.get()).get('profileStatus'), undefined)

  const organization = 'organization:' + crypto.randomUUID()
  const enterprise = 'enterprise:' + crypto.randomUUID()
  const ownership = ownershipServices(
    accounts,
    mayManageOwners,
    async (id) => (await db.collection('users').doc(id).get()).exists,
  )
  const createOrganization = () => ownership.create(organization, userId)
  const createEnterprise = () => ownership.create(enterprise, userId, '舊名稱', organization)
  const created = { status: 'ok', version: 1 }
  assert.deepEqual(await Promise.all([createOrganization(), createOrganization()]), [
    created,
    created,
  ])
  assert.deepEqual(await Promise.all([createEnterprise(), createEnterprise()]), [created, created])
  assert.equal(
    (await ownership.rename('stranger', organization, 2, '非法修改')).status,
    'forbidden',
  )
  assert.equal((await ownership.rename(userId, enterprise, 1, '新企業')).status, 'ok')
  assert.equal((await ownership.rename(userId, organization, 2, '新組織')).status, 'ok')
  assert.deepEqual(await createOrganization(), created)
  assert.deepEqual(await createEnterprise(), created)
  assert.equal((await ownership.create(organization, userId, '不同請求')).status, 'conflict')
  assert.equal(
    (await ownership.create(enterprise, userId, '不同請求', organization)).status,
    'conflict',
  )
  assert.equal((await ownership.remove(userId, enterprise, 2)).status, 'conflict')
  assert.equal(await removeFirestoreProfile(userId), false)
  assert.equal((await db.doc('accountIdentityDeletions/' + userId).get()).exists, false)

  const teams = { ...accounts, mayManage: mayManageOwners }
  const orgTeam = organization + '/' + crypto.randomUUID()
  const orgChild = organization + '/' + crypto.randomUUID()
  const enterpriseTeam = enterprise + '/' + crypto.randomUUID()
  assert.equal(
    (
      await manageTeam(
        userId,
        {
          action: 'create',
          accountId: organization,
          teamId: orgTeam,
          name: '上層',
          expectedVersion: 3,
        },
        teams,
      )
    ).status,
    'ok',
  )
  assert.equal(
    (
      await manageTeam(
        userId,
        {
          action: 'create',
          accountId: organization,
          teamId: orgChild,
          parentTeamId: orgTeam,
          name: '子團隊',
          expectedVersion: 4,
        },
        teams,
      )
    ).status,
    'ok',
  )
  assert.equal(
    (
      await manageTeam(
        userId,
        { action: 'delete', accountId: organization, teamId: orgTeam, expectedVersion: 5 },
        teams,
      )
    ).status,
    'conflict',
  )
  assert.equal(
    (
      await manageTeam(
        userId,
        {
          action: 'rename',
          accountId: organization,
          teamId: orgChild,
          name: '新團隊',
          expectedVersion: 5,
        },
        teams,
      )
    ).status,
    'ok',
  )
  assert.equal(
    (
      await manageTeam(
        userId,
        { action: 'delete', accountId: organization, teamId: orgChild, expectedVersion: 6 },
        teams,
      )
    ).status,
    'ok',
  )
  assert.equal(
    (
      await manageTeam(
        userId,
        {
          action: 'create',
          accountId: enterprise,
          teamId: enterpriseTeam,
          name: '企業團隊',
          expectedVersion: 2,
        },
        teams,
      )
    ).status,
    'ok',
  )
  assert.equal(
    (
      await manageTeam(
        userId,
        { action: 'link', accountId: organization, teamId: enterpriseTeam, expectedVersion: 7 },
        teams,
      )
    ).status,
    'ok',
  )
  assert.equal(
    (
      await manageTeam(
        userId,
        { action: 'delete', accountId: enterprise, teamId: enterpriseTeam, expectedVersion: 3 },
        teams,
      )
    ).status,
    'conflict',
  )

  assert.deepEqual(
    await repos.create(
      createRepository(
        { id: 'repo', name: '舊庫', owner: { id: organization, kind: 'Organization' } },
        userId,
        Date.now(),
      ),
      userId,
      8,
    ),
    { id: 'repo', name: '舊庫' },
  )
  assert.deepEqual(
    await repos.create(
      createRepository(
        { id: 'other', name: 'Taken', owner: { id: organization, kind: 'Organization' } },
        userId,
        Date.now(),
      ),
      userId,
      8,
    ),
    { id: 'other', name: 'Taken' },
  )
  assert.equal(await repos.rename(organization, 'repo', 'taken', 8), false)
  assert.equal(await repos.rename(organization, 'repo', '新庫', 8), true)
  assert.equal(
    (await repos.list(organization, userId)).find((row) => row.id === 'repo')?.name,
    '新庫',
  )
  const createProject = () => projects.create(organization, 'project', '舊專案', 8)
  const [originalProject, concurrentReplay] = await Promise.all([createProject(), createProject()])
  assert.equal(originalProject?.number, 1)
  assert.deepEqual(concurrentReplay, originalProject)
  assert.equal(await projects.rename(organization, 'project', '新專案', 7), false)
  assert.equal(await projects.rename(organization, 'project', '新專案', 8), true)
  assert.equal((await projects.list(organization, userId, 8))[0]?.title, '新專案')
  assert.deepEqual(await createProject(), originalProject)
  assert.equal(await projects.create(organization, 'project', '新專案', 8), undefined)
  assert.equal((await ownership.remove(userId, organization, 8)).status, 'conflict')
  assert.equal(await projects.remove(organization, 'project', 8), true)
  assert.deepEqual(await createProject(), originalProject)
  assert.deepEqual(await projects.list(organization, userId, 8), [])
  assert.equal(await projects.create(organization, 'project', '重送建立', 8), undefined)
  assert.equal((await projects.create(organization, 'next', '下一個專案', 8))?.number, 2)
  assert.equal(await projects.remove(organization, 'next', 8), true)
  assert.equal(await repos.remove(organization, 'repo', 8), true)
  assert.equal(await repos.remove(organization, 'other', 8), true)
  assert.equal(
    (
      await manageTeam(
        userId,
        { action: 'unlink', accountId: organization, teamId: enterpriseTeam, expectedVersion: 8 },
        teams,
      )
    ).status,
    'ok',
  )
  assert.equal(
    (
      await manageTeam(
        userId,
        {
          action: 'rename',
          accountId: enterprise,
          teamId: enterpriseTeam,
          name: '新企業團隊',
          expectedVersion: 3,
        },
        teams,
      )
    ).status,
    'ok',
  )
  assert.equal(
    (await accounts.read(enterprise))?.teams?.find((team) => team.id === enterpriseTeam)?.name,
    '新企業團隊',
  )
  assert.equal(
    (
      await manageTeam(
        userId,
        { action: 'delete', accountId: enterprise, teamId: enterpriseTeam, expectedVersion: 4 },
        teams,
      )
    ).status,
    'ok',
  )
  assert.equal(
    (
      await manageTeam(
        userId,
        { action: 'detach', accountId: organization, enterpriseId: enterprise, expectedVersion: 9 },
        teams,
      )
    ).status,
    'ok',
  )
  assert.equal(
    await repos.create(
      createRepository(
        {
          id: 'stale-org-repo',
          name: '過期請求',
          owner: { id: organization, kind: 'Organization' },
        },
        userId,
        Date.now(),
      ),
      userId,
      9,
    ),
    false,
  )
  assert.equal(await projects.create(organization, 'stale-org-project', '過期請求', 9), undefined)
  assert.equal((await ownership.remove(userId, enterprise, 5)).status, 'ok')
  assert.equal((await ownership.remove(userId, organization, 10)).status, 'ok')

  assert.equal(await removeFirestoreProfile(userId), true)
  assert.equal(await firebaseSessionPrincipal(new Request(origin, { headers })), undefined)
  assert.equal(await accounts.create('organization:' + crypto.randomUUID(), userId), false)
  assert.equal(
    await repos.create(
      createRepository(
        { id: 'stale-repo', name: '過期請求', owner: { id: userId, kind: 'User' } },
        userId,
        Date.now(),
      ),
      userId,
    ),
    false,
  )
  assert.equal(await projects.create(userId, 'stale-project', '過期請求'), undefined)
  const registeredAgain = await register()
  assert.notEqual(registeredAgain, userId)
  assert.ok(await removeFirestoreProfile(registeredAgain))
})

void test('刪庫只清理該庫的 Watch 和里程碑提醒，回滾保留兩者', async (t) => {
  const db = firestoreTest(t)
  let stagedRemoval: (() => void) | undefined
  const watch = db.doc('repositorySubscriptions/w')
  const milestone = db.doc('sourceReminderSubscriptions/m')
  const other = db.doc('sourceReminderSubscriptions/other')
  const project = db.doc('sourceReminderSubscriptions/project')
  await Promise.all([
    watch.set({ subject: 'u', repositoryId: 'r' }),
    milestone.set({ recipientId: 'u', target: { kind: 'milestone', repositoryId: 'r' } }),
    other.set({ recipientId: 'u', target: { kind: 'milestone', repositoryId: 'another' } }),
    project.set({ recipientId: 'u', target: { kind: 'project-date', projectId: 'r' } }),
  ])
  const remove = (rollback: boolean) =>
    db.runTransaction((tx) =>
      withFirestoreTransactionScope(db, tx, async (scope) => {
        const clear = await prepareRepositorySubscriptionRemoval(scope, 'r')
        stagedRemoval = clear
        clear()
        if (rollback) throw new Error('rollback cleanup')
      }),
    )
  await assert.rejects(remove(true), /rollback cleanup/)
  assert.ok(stagedRemoval)
  assert.throws(stagedRemoval, /交易範圍已結束/)
  for (const ref of [watch, milestone, other, project]) assert.equal((await ref.get()).exists, true)
  await remove(false)
  assert.throws(stagedRemoval, /交易範圍已結束/)
  for (const ref of [watch, milestone]) assert.equal((await ref.get()).exists, false)
  for (const ref of [other, project]) assert.equal((await ref.get()).exists, true)
})
