import {
  listEligibleRepositoryActivities,
  performActivity,
} from '../../src/bootstrap/operations/repository/activity.server.ts'
import { createRepository } from '../../src/contexts/repository/domain/repository/repository.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreRepositories } from '../../src/bootstrap/dependencies/repository/firestore/repository.server.ts'
import {
  participationAccess,
  participationHandlers,
  readOwnActiveParticipation,
} from '../../src/contexts/resource/contracts/application.ts'
import { firestoreTest } from '../support/firestore.ts'
import {
  activity,
  readOwnActivity,
} from '../../src/infrastructure/persistence/repository/firestore/activity.server.ts'
import { firestoreEventBus } from '../../src/infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import { firestoreTransaction } from '../../src/infrastructure/integrations/firebase-admin/firestore/transaction-scope.server.ts'

void test('活動交易原子記錄事件，拒絕並行、過期操作與撤權後讀取', async (t) => {
  const db = firestoreTest(t)
  const scope = { ownerId: 'organization:sample', repositoryId: 'repo' }
  let archived = false
  let allowed = true
  const bus = firestoreEventBus(db, [
    {
      name: 'test-checkout',
      type: 'activity.checked-out',
      handle(delivery, event) {
        const { db: inputDb, transaction } = firestoreTransaction(delivery)
        transaction.create(inputDb.collection('testActivityDeliveries').doc(event.id), {
          sessionId: event.sessionId,
        })
      },
    },
  ])
  const authorizedAttempts = new WeakSet<object>()
  const run = (subject: string, input: Parameters<typeof activity>[4]) =>
    activity(
      db,
      (attempt) => {
        assert.equal(firestoreTransaction(attempt).db, db)
        if (allowed) authorizedAttempts.add(attempt)
        return Promise.resolve(
          allowed ? { canManage: subject === 'manager', archived, ownerGeneration: 0 } : undefined,
        )
      },
      {
        ...bus,
        publish(attempt, event) {
          assert.ok(authorizedAttempts.has(attempt), '事件必須沿用已授權的交易範圍')
          bus.publish(attempt, event)
        },
      },
      subject,
      input,
      participationHandlers,
    )
  const a = { ...scope, action: 'check-in', requestId: 'a' } as const
  const b = { ...a, requestId: 'b' }
  const attempts = await Promise.all([run('member', a), run('member', b)])
  assert.equal(attempts.filter(({ status }) => status === 'ok').length, 1)
  const winner = attempts[0].status === 'ok' ? a : b
  assert.equal((await run('member', winner)).status, 'ok')
  assert.equal(
    (
      await run('member', {
        ...winner,
        location: { latitude: 25, longitude: 121, accuracy: 5, capturedAt: 1 },
      })
    ).status,
    'conflict',
  )

  const list = { ...scope, action: 'list' } as const
  const entered = await run('member', list)
  assert.ok(entered.status === 'ok' && 'current' in entered && entered.current)
  const sessionId = entered.current.id
  const ownActive = (subject: string) =>
    readOwnActivity(
      db,
      () =>
        Promise.resolve(allowed ? { canManage: false, archived, ownerGeneration: 0 } : undefined),
      subject,
      readOwnActiveParticipation,
    )
  assert.deepEqual(await ownActive('member'), {
    status: 'ok',
    ...scope,
    sessionId,
    ownerGeneration: 0,
    checkedInAt: entered.current.checkedInAt,
  })
  assert.deepEqual(await ownActive('other'), { status: 'none' })
  archived = true
  assert.deepEqual(await ownActive('member'), { status: 'unavailable' })
  archived = false
  allowed = false
  assert.deepEqual(await ownActive('member'), { status: 'unavailable' })
  allowed = true
  const stranger = await run('other', list)
  assert.ok(stranger.status === 'ok' && 'sessions' in stranger && stranger.sessions)
  assert.equal(stranger.sessions.length, 0)
  const manager = await run('manager', list)
  assert.ok(manager.status === 'ok' && 'sessions' in manager && manager.sessions)
  assert.equal(manager.sessions.length, 1)

  const checkout = { ...scope, action: 'check-out', requestId: 'checkout', sessionId } as const
  assert.equal((await run('other', checkout)).status, 'conflict')
  assert.equal((await run('member', checkout)).status, 'ok')
  assert.equal((await run('member', checkout)).status, 'ok')
  assert.deepEqual(await ownActive('member'), { status: 'none' })
  const history = await run('member', list)
  assert.ok(history.status === 'ok' && 'sessions' in history)
  assert.equal(history.current, null)
  assert.ok(history.sessions[0].checkedOutAt !== undefined)
  const focused = await run('member', { ...list, sessionId })
  assert.ok('sessions' in focused && focused.sessions.at(0)?.id === sessionId)
  const privateLink = await run('manager', { ...list, sessionId })
  assert.ok('sessions' in privateLink && privateLink.sessions.length === 0)
  const participation = await run('manager', { ...scope, action: 'participation' })
  assert.ok(
    participation.status === 'ok' && 'participants' in participation && participation.participants,
  )
  assert.deepEqual(participation.participants, ['member'])
  assert.deepEqual(Object.values(participation.calendar), [1])
  const events = await db.doc('repositories/repo').collection('events').get()
  assert.deepEqual(
    events.docs
      .map((doc) => doc.get('type'))
      .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
    ['activity.checked-in', 'activity.checked-out'],
  )
  assert.equal((await db.collection('testActivityDeliveries').get()).size, 1)

  const sessions = db
    .doc('repositories/repo/activityOwners/organization:sample')
    .collection('activitySessions')
  const batch = db.batch()
  for (let i = 0; i < 51; i++) {
    batch.create(sessions.doc('legacy-' + i), { subject: i ? 'member' : 'early', checkedInAt: i })
  }
  await batch.commit()
  const projected = await run('manager', { ...scope, action: 'participation', from: 0, until: 51 })
  assert.ok('participants' in projected)
  assert.deepEqual(projected.participants, ['early', 'member'])
  assert.deepEqual(projected.calendar, { '1970-01-01': 51 })
  const filtered = {
    ...scope,
    action: 'participation',
    member: 'member',
    from: 0,
    until: 50,
  } as const
  const named = await run('manager', filtered)
  assert.ok('participants' in named)
  assert.deepEqual(named.participants, ['member'])
  assert.deepEqual(named.calendar, { '1970-01-01': 49 })
  const restricted = await run('other', { ...scope, action: 'participation', member: 'member' })
  assert.ok('participants' in restricted)
  assert.deepEqual(restricted.participants, [])

  archived = true
  assert.equal((await run('member', checkout)).status, 'ok')
  assert.equal(
    (await run('member', { ...checkout, sessionId: 'another-session' })).status,
    'conflict',
  )
  assert.equal((await run('member', { ...a, requestId: 'new' })).status, 'conflict')
  allowed = false
  assert.equal((await run('member', list)).status, 'forbidden')
})

void test('未配對簽到不阻止封存與移轉；歷史不改寫，歸屬世代隔離配對與收據', async (t) => {
  const db = firestoreTest(t)
  const ownerId = 'organization:sample'
  const subject = 'member'
  const repositoryId = 'repo'
  const scope = { ownerId, repositoryId }
  await Promise.all([
    db.doc('users/member').set({ displayName: 'Member' }),
    db.doc('accounts/' + ownerId).set({ version: 1, members: [subject], directOwners: [subject] }),
  ])
  const store = firestoreRepositories(db)
  assert.ok(
    await store.create(
      createRepository(
        { id: repositoryId, name: 'Repo', owner: { id: ownerId, kind: 'Organization' } },
        subject,
        Date.now(),
      ),
      subject,
      1,
    ),
  )
  const bus = firestoreEventBus(db, [])
  const run = (input: Parameters<typeof activity>[4]) =>
    activity(
      db,
      async (attempt) =>
        participationAccess(
          subject,
          ownerId,
          await store.permission(firestoreTransaction(attempt).transaction, repositoryId, subject),
        ),
      bus,
      subject,
      input,
      participationHandlers,
    )
  const start = { ...scope, action: 'check-in', requestId: 'start' } as const
  const transfer = {
    repositoryId,
    subject,
    sourceOwnerId: ownerId,
    destinationOwnerId: subject,
    requestId: 'transfer',
  }
  assert.equal((await run(start)).status, 'ok')
  const list = await run({ ...scope, action: 'list' })
  assert.ok('current' in list && list.current)
  const checkout = {
    ...scope,
    action: 'check-out',
    requestId: 'finish',
    sessionId: list.current.id,
  } as const
  const history = db.doc(
    'repositories/repo/activityOwners/' + ownerId + '/activitySessions/' + checkout.sessionId,
  )
  const original = (await history.get()).data()
  assert.equal(await store.setArchived(ownerId, repositoryId, true, 1), true)
  assert.equal((await store.read(repositoryId))?.archived, true)
  assert.equal((await run(start)).status, 'ok')
  assert.equal((await run(checkout)).status, 'conflict')
  assert.equal((await run({ ...start, requestId: 'new' })).status, 'conflict')
  assert.deepEqual((await history.get()).data(), original)
  assert.equal(await store.setArchived(ownerId, repositoryId, false, 1), true)
  const restored = await run({ ...scope, action: 'list' })
  assert.ok('current' in restored && restored.current?.id === checkout.sessionId)
  // A missing checkout is an observation, not a promise that blocks container governance.
  assert.equal(await store.transfer(transfer, 1, null), true)
  assert.equal((await run({ ...scope, action: 'list' })).status, 'forbidden')
  assert.equal((await run(checkout)).status, 'forbidden')
  assert.equal(
    await store.transfer(
      { ...transfer, requestId: 'back', sourceOwnerId: subject, destinationOwnerId: ownerId },
      null,
      1,
    ),
    true,
  )
  const returned = await run({ ...scope, action: 'list' })
  assert.ok('current' in returned)
  assert.equal(returned.current, null)
  assert.ok(
    returned.sessions.some(
      (session) => session.id === checkout.sessionId && session.checkedOutAt === undefined,
    ),
  )
  assert.equal((await run(start)).status, 'conflict')
  assert.equal((await run(checkout)).status, 'conflict')
  assert.equal(
    (await run({ ...start, requestId: 'delayed-new-id', expectedOwnerGeneration: 0 })).status,
    'conflict',
  )
  assert.equal(
    (await run({ ...start, requestId: 'new-generation', expectedOwnerGeneration: 2 })).status,
    'ok',
  )
  const next = await run({ ...scope, action: 'list' })
  assert.ok('current' in next && next.current)
  assert.notEqual(next.current.id, checkout.sessionId)
  assert.deepEqual((await history.get()).data(), original)
  assert.equal((await run({ ...checkout, requestId: 'late' })).status, 'conflict')
  assert.equal(
    (await run({ ...checkout, requestId: 'finish-next', sessionId: next.current.id })).status,
    'ok',
  )
})

void test('並行封存保留先成立的簽到，封存後禁止新寫入', async (t) => {
  const db = firestoreTest(t)
  const ownerId = 'organization:sample'
  const subject = 'member'
  const repositoryId = 'repo'
  await db
    .doc('accounts/' + ownerId)
    .set({ version: 1, members: [subject], directOwners: [subject] })
  const store = firestoreRepositories(db)
  assert.ok(
    await store.create(
      createRepository(
        { id: repositoryId, name: 'Repo', owner: { id: ownerId, kind: 'Organization' } },
        subject,
        Date.now(),
      ),
      subject,
      1,
    ),
  )
  const [start, archive] = await Promise.all([
    activity(
      db,
      async (attempt) =>
        participationAccess(
          subject,
          ownerId,
          await store.permission(firestoreTransaction(attempt).transaction, repositoryId, subject),
        ),
      firestoreEventBus(db, []),
      subject,
      { ownerId, repositoryId, action: 'check-in', requestId: 'start' },
      participationHandlers,
    ),
    store.setArchived(ownerId, repositoryId, true, 1),
  ])
  assert.equal(archive, true)
  assert.equal((await store.read(repositoryId))?.archived, true)
  const sessions = db
    .doc('repositories/repo/activityOwners/' + ownerId)
    .collection('activitySessions')
  const records = await sessions.get()
  assert.equal(records.size, start.status === 'ok' ? 1 : 0)
  assert.ok(records.docs.every((row) => row.get('checkedOutAt') === undefined))
  assert.equal(
    (
      await activity(
        db,
        async (attempt) =>
          participationAccess(
            subject,
            ownerId,
            await store.permission(
              firestoreTransaction(attempt).transaction,
              repositoryId,
              subject,
            ),
          ),
        firestoreEventBus(db, []),
        subject,
        { ownerId, repositoryId, action: 'check-in', requestId: 'after-archive' },
        participationHandlers,
      )
    ).status,
    'conflict',
  )
  assert.deepEqual(
    (await sessions.get()).docs.map((row) => row.data()),
    records.docs.map((row) => row.data()),
  )
})

void test('同一 User 跨儲存庫及 Owner 只允許一筆有效簽到，失效來源不改寫歷史', async (t) => {
  const db = firestoreTest(t)
  const subject = 'member'
  const a = { ownerId: 'organization:a', repositoryId: 'repo-a' }
  const b = { ownerId: a.ownerId, repositoryId: 'repo-b' }
  const c = { ownerId: 'organization:c', repositoryId: 'repo-c' }
  for (const ownerId of [a.ownerId, c.ownerId]) {
    await db.doc('accounts/' + ownerId).set({
      members: [subject, 'other'],
      directOwners: [subject],
      version: 1,
    })
  }
  for (const scope of [a, b, c]) {
    await db.doc('repositories/' + scope.repositoryId).set({
      ownerId: scope.ownerId,
      archived: false,
    })
  }
  const store = firestoreRepositories(db)
  const bus = firestoreEventBus(db, [])
  const run = (input: Parameters<typeof activity>[4], actor = subject) =>
    activity(
      db,
      async (attempt, { ownerId, repositoryId }) =>
        participationAccess(
          actor,
          ownerId,
          await store.permission(firestoreTransaction(attempt).transaction, repositoryId, actor),
        ),
      bus,
      actor,
      input,
      participationHandlers,
    )
  const enter = (scope: typeof a, requestId: string, actor = subject) =>
    run({ ...scope, action: 'check-in', requestId }, actor)
  const list = (scope: typeof a) => run({ ...scope, action: 'list' })
  const readActive = (actor = subject) =>
    readOwnActivity(
      db,
      async (attempt, { ownerId, repositoryId }) =>
        participationAccess(
          actor,
          ownerId,
          await store.permission(firestoreTransaction(attempt).transaction, repositoryId, actor),
        ),
      actor,
      readOwnActiveParticipation,
    )

  const history = (scope: typeof a) =>
    db
      .doc('repositories/' + scope.repositoryId + '/activityOwners/' + scope.ownerId)
      .collection('activitySessions')
  const pointer = db.doc('activeCheckIns/' + subject)
  const scopes = [a, b, c]
  const results = await Promise.all(scopes.map((scope) => enter(scope, 'race')))
  assert.equal(results.filter(({ status }) => status === 'ok').length, 1)
  const winner = scopes[results.findIndex(({ status }) => status === 'ok')]
  const loser = scopes.find((scope) => scope !== winner)!
  const current = await list(winner)
  assert.ok('current' in current && current.current)
  assert.equal(current.activeElsewhere, false)
  const sessionId = current.current.id
  assert.deepEqual((await pointer.get()).data(), { ...winner, sessionId, ownerGeneration: 0 })
  assert.deepEqual(await readActive(), {
    status: 'ok',
    ...winner,
    sessionId,
    ownerGeneration: 0,
    checkedInAt: current.current.checkedInAt,
  })
  assert.deepEqual(await readActive('other'), { status: 'none' })

  for (const scope of scopes.filter((currentScope) => currentScope !== winner)) {
    const blocked = await list(scope)
    assert.ok('current' in blocked)
    assert.equal(blocked.current, null)
    assert.equal(blocked.activeElsewhere, true)
    assert.equal((await history(scope).get()).size, 0)
    assert.equal(
      (
        await db
          .doc('repositories/' + scope.repositoryId)
          .collection('events')
          .get()
      ).size,
      0,
    )
  }
  const wrong = { ...loser, action: 'check-out', requestId: 'wrong', sessionId } as const
  assert.equal((await run(wrong)).status, 'conflict')
  assert.equal((await enter(winner, 'race')).status, 'ok')
  assert.equal((await enter(loser, 'blocked')).status, 'conflict')
  const checkout = { ...winner, action: 'check-out', requestId: 'exit', sessionId } as const
  assert.equal((await run(checkout)).status, 'ok')
  assert.equal((await pointer.get()).exists, false)
  assert.equal((await enter(loser, 'after-exit')).status, 'ok')
  assert.equal((await run(checkout)).status, 'ok')
  assert.equal((await pointer.get()).get('repositoryId'), loser.repositoryId)
  const previous = await list(loser)
  assert.ok('current' in previous && previous.current)
  const prior = history(loser).doc(previous.current.id)
  const before = (await prior.get()).data()
  await db.doc('repositories/' + loser.repositoryId).update({ archived: true })
  assert.deepEqual(await readActive(), { status: 'unavailable' })
  assert.equal((await pointer.get()).get('repositoryId'), loser.repositoryId)
  assert.equal((await enter(winner, 'after-archive')).status, 'ok')
  assert.deepEqual((await prior.get()).data(), before)
  await db.doc('repositories/' + loser.repositoryId).update({ archived: false })
  const restored = await list(loser)
  assert.ok('current' in restored)
  assert.equal(restored.current, null)
  assert.equal(restored.activeElsewhere, true)
  const next = await list(winner)
  assert.ok('current' in next && next.current)
  const beforeRevocation = await history(winner).doc(next.current.id).get()
  const destination = scopes.find((scope) => scope.ownerId !== winner.ownerId)!
  await db.doc('accounts/' + winner.ownerId).update({
    members: ['other'],
    directOwners: ['other'],
    version: 2,
  })
  assert.deepEqual(await readActive(), { status: 'unavailable' })
  assert.equal((await pointer.get()).get('repositoryId'), winner.repositoryId)
  assert.equal((await enter(destination, 'after-revocation')).status, 'ok')
  assert.deepEqual((await beforeRevocation.ref.get()).data(), beforeRevocation.data())
  assert.equal((await pointer.get()).get('repositoryId'), destination.repositoryId)
  const legacy = db.doc(
    'repositories/' + destination.repositoryId + '/activityOwners/' + destination.ownerId,
  )
  assert.equal((await legacy.collection('active').get()).size, 0)
  // A damaged pointer must not be mistaken for an unused slot or overwritten.
  const corrupt = { ...destination, sessionId: 'missing', ownerGeneration: 0 }
  await pointer.set(corrupt)
  const beforeCorrupt = await history(destination).get()
  assert.equal((await enter(destination, 'corrupt')).status, 'conflict')
  assert.deepEqual((await pointer.get()).data(), corrupt)
  assert.deepEqual(
    (await history(destination).get()).docs.map((doc) => doc.data()),
    beforeCorrupt.docs.map((doc) => doc.data()),
  )
})

void test('本人快捷候選重驗完整讀權、成員、封存及世代，且不寫入', async (t) => {
  const db = firestoreTest(t)
  const subject = 'member'
  const org = 'organization:11111111-1111-4111-8111-111111111111'
  const restricted = 'organization:22222222-2222-4222-8222-222222222222'
  const outsider = 'organization:33333333-3333-4333-8333-333333333333'
  const personal = crypto.randomUUID()
  const member = crypto.randomUUID()
  const archived = crypto.randomUUID()
  const summaryOnly = crypto.randomUUID()
  const foreign = crypto.randomUUID()
  for (const [id, members, permission] of [
    [org, [subject], 'read'],
    [restricted, [subject], 'none'],
    [outsider, ['other'], 'read'],
  ] as const) {
    await db.doc('accounts/' + id).set({
      name: id,
      members,
      directOwners: ['other'],
      version: 1,
      repositoryBasePermission: permission,
    })
  }
  for (const [id, ownerId, name, extras] of [
    [personal, subject, 'Personal', {}],
    [member, org, 'Member', { ownerGeneration: 4 }],
    [archived, org, 'Archived', { archived: true }],
    [summaryOnly, restricted, 'Summary', { directReaders: [subject] }],
    [foreign, outsider, 'Visitor', { directRoles: [{ uid: subject, role: 'read' }] }],
  ] as const) {
    await db
      .doc('repositories/' + id)
      .set({ ownerId, name, nameKey: name.toLowerCase(), archived: false, ...extras })
  }
  const read = () => listEligibleRepositoryActivities({ subject }, db)
  const candidate = (ownerId: string, repositoryId: string, name: string, ownerGeneration = 0) => ({
    ownerId,
    repositoryId,
    name,
    ownerGeneration,
    canManage: false,
  })
  assert.deepEqual(await read(), {
    status: 'ok',
    repositories: [candidate(subject, personal, 'Personal'), candidate(org, member, 'Member', 4)],
  })
  assert.deepEqual(await read(), await read())
  await db.doc('repositories/' + member).update({ ownerId: outsider, ownerGeneration: 5 })
  assert.deepEqual(await read(), {
    status: 'ok',
    repositories: [candidate(subject, personal, 'Personal')],
  })
  await db.doc('repositories/' + member).update({ ownerId: org, ownerGeneration: 6 })
  assert.deepEqual(await read(), {
    status: 'ok',
    repositories: [candidate(subject, personal, 'Personal'), candidate(org, member, 'Member', 6)],
  })
  await db.doc('accounts/' + org).update({ members: [] })
  assert.deepEqual(await read(), {
    status: 'ok',
    repositories: [candidate(subject, personal, 'Personal')],
  })
  await db.doc('repositories/' + personal).update({ archived: true })
  assert.deepEqual(await read(), { status: 'ok', repositories: [] })
  assert.equal((await db.doc('activeCheckIns/' + subject).get()).exists, false)
  for (const id of [personal, member, archived, summaryOnly, foreign])
    assert.equal(
      (
        await db
          .doc('repositories/' + id)
          .collection('events')
          .get()
      ).size,
      0,
    )
})

void test('Activity refuses a command bound to a different authenticated subject before opening a source transaction', async () => {
  const scope = {
    ownerId: 'organization:' + crypto.randomUUID(),
    repositoryId: crypto.randomUUID(),
    expectedSubject: 'previous-viewer',
  }
  const actor = { subject: 'current-viewer' }
  assert.deepEqual(
    await performActivity(actor, { ...scope, action: 'check-in', requestId: crypto.randomUUID() }),
    { status: 'forbidden' },
  )
  assert.deepEqual(await performActivity(actor, { ...scope, action: 'list' }), {
    status: 'forbidden',
  })
})
