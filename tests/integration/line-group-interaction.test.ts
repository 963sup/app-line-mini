import { resolveLineResource } from '../../src/bootstrap/operations/line-messaging/line-resource-scope.server.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash, randomUUID } from 'node:crypto'
import { handleLineGroupInteraction } from '../../src/bootstrap/operations/line-messaging/line-group-interaction.server.ts'
import { manageLineGroupBinding } from '../../src/bootstrap/operations/account/line-group-bindings.server.ts'
import { withFirestoreTransactionScope } from '../../src/infrastructure/integrations/firebase-admin/firestore/transaction-scope.server.ts'
import { processReply } from '../../src/infrastructure/integrations/line/messaging/delivery/reply.server.ts'
import { openInbox } from '../../src/infrastructure/integrations/line/messaging/inbox/inbox.server.ts'
import { firestoreEventBus } from '../../src/infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import { lineGroupBindings } from '../../src/infrastructure/persistence/account/firestore/line-group-bindings.server.ts'
import type { LineBindingInput } from '../../src/contexts/account/contracts/application.ts'
import { mockSubject } from '../../mocks/config/mock-values.ts'
import { firestoreTest } from '../support/firestore.ts'

void test('LINE 打卡交易拒絕越界及歧義，並行重送只留下單次活動、回覆與追溯紀錄', async (t) => {
  const db = firestoreTest(t)
  const bus = firestoreEventBus(db, [])
  const store = lineGroupBindings(db)
  const groupId = 'C' + 'a'.repeat(32)
  const anotherGroup = 'C' + 'b'.repeat(32)
  const unboundGroup = 'C' + 'c'.repeat(32)
  const ownerId = 'organization:' + randomUUID()
  const actor = 'owner'
  const target = { ownerId, incarnation: '0', allowed: ['check-in-out' as const] }
  const first = { kind: 'Repository', id: randomUUID() } as const
  const second = { kind: 'Repository', id: randomUUID() } as const
  await db.doc('accounts/' + ownerId).set({ members: [actor], directOwners: [actor], version: 1 })
  for (const repo of [first, second]) {
    await db.doc('repositories/' + repo.id).set({ ownerId, archived: false })
  }

  async function settings(input: LineBindingInput) {
    const result = await db.runTransaction((tx) =>
      withFirestoreTransactionScope(db, tx, (scope) =>
        manageLineGroupBinding(scope, input, actor, target),
      ),
    )
    assert.equal(result.status, 'ok')
    return result
  }
  async function bind(resource: typeof first, group: string, identityTime: number) {
    await store.identify(actor, group, identityTime)
    await settings({ action: 'bind', resource, groupId: group })
    await settings({
      action: 'set-capability',
      resource,
      groupId: group,
      capability: 'check-in-out',
      enabled: true,
    })
  }

  const identityTime = Date.now() - 1_000
  await bind(first, groupId, identityTime)
  await bind(second, groupId, identityTime + 1)
  await bind(second, anotherGroup, identityTime)
  const send = (
    text: string,
    group = groupId,
    subject: string | null = actor,
    eventId = randomUUID(),
    timestamp = Date.now(),
  ) =>
    handleLineGroupInteraction(
      {
        destination: 'bot',
        eventId,
        groupId: group,
        userId: mockSubject,
        text,
        timestamp,
        replyToken: eventId,
      },
      { identity: () => Promise.resolve(subject ? { subject } : undefined), db, events: bus },
    )
  const audit = async () =>
    (await db.collection('lineGroupInteractions').get()).docs.map((doc) => doc.data())
  const activity = (id: string) =>
    db.collection('repositories/' + id + '/activityOwners/' + ownerId + '/activitySessions')
  await send('簽到')
  await send('簽到 ' + first.id, groupId, 'outsider')
  await send('簽到', groupId, null)
  await send('簽到', unboundGroup)
  await send('簽到 ' + first.id, anotherGroup)
  await settings({ action: 'set-state', resource: first, groupId, enabled: false })
  await send('簽到 ' + first.id)
  assert.deepEqual(
    (await audit())
      .map((row) => row.result)
      .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
    ['ambiguous', 'disabled', 'forbidden', 'unauthenticated', 'unbound', 'unbound'],
  )
  assert.equal((await activity(first.id).get()).size, 0)
  assert.equal((await activity(second.id).get()).size, 0)

  await settings({ action: 'set-state', resource: first, groupId, enabled: true })
  await db.doc('repositories/' + first.id).update({ addressRadiusMeters: 500 })
  await send('簽到 ' + first.id)
  assert.ok((await audit()).some((row) => row.result === 'location-required'))
  await db.doc('repositories/' + first.id).set({ ownerId, archived: false })
  // A receipt written before the ownership transfer must suppress a fresh delivery.
  const previous = randomUUID()
  const key = createHash('sha256')
    .update(JSON.stringify(['bot', previous]))
    .digest('hex')
  const receipt = db.collection('lineGroupInteractions').doc(key)
  const existing = {
    eventId: previous,
    groupId,
    subject: actor,
    resource: first,
    capability: 'check-in-out',
    action: 'check-in',
    result: 'disabled',
    occurredAt: identityTime,
  }
  await receipt.create(existing)
  assert.equal(await send('簽到 ' + first.id, groupId, actor, previous), undefined)
  assert.deepEqual((await receipt.get()).data(), existing)
  assert.equal((await activity(first.id).get()).size, 0)

  const failedEvent = randomUUID()
  const auditBefore = (await audit()).length
  const failingBus = {
    ...bus,
    publish(scope: Parameters<typeof bus.publish>[0], event: Parameters<typeof bus.publish>[1]) {
      bus.publish(scope, event)
      throw Error('injected event publication failure')
    },
  }
  await assert.rejects(
    handleLineGroupInteraction(
      {
        destination: 'bot',
        eventId: failedEvent,
        groupId,
        userId: mockSubject,
        text: '簽到 ' + first.id,
        timestamp: Date.now(),
        replyToken: failedEvent,
      },
      { identity: () => Promise.resolve({ subject: actor }), db, events: failingBus },
    ),
    /injected event publication failure/,
  )
  assert.equal((await activity(first.id).get()).size, 0)
  assert.equal((await db.doc('activeCheckIns/' + actor).get()).exists, false)
  assert.equal((await audit()).length, auditBefore)
  assert.equal((await db.collection('repositories/' + first.id + '/events').get()).size, 0)
  // Force a real Firestore create-precondition failure after the source and audit writes
  // have both been staged. Only the fixture's pre-existing reply may remain.
  const collisionEvent = randomUUID()
  const collisionJob = await db.runTransaction((tx) =>
    Promise.try(() =>
      openInbox(db).stageReply(
        tx,
        'bot',
        collisionEvent,
        'token',
        { type: 'text', text: 'Existing reply' },
        Date.now(),
      ),
    ),
  )
  const job = db.doc('lineJobs/' + collisionJob)
  const originalJob = (await job.get()).data()
  await assert.rejects(send('簽到 ' + first.id, groupId, actor, collisionEvent))
  assert.equal((await activity(first.id).get()).size, 0)
  assert.equal((await audit()).length, auditBefore)
  assert.equal((await db.collection('repositories/' + first.id + '/events').get()).size, 0)
  assert.deepEqual((await job.get()).data(), originalJob)
  await job.delete()
  // The same event can now complete; there was no partial durable trace.
  const eventId = failedEvent
  const results = await Promise.all([
    send('簽到 ' + first.id, groupId, actor, eventId),
    send('簽到 ' + first.id, groupId, actor, eventId),
  ])
  const inbox = openInbox(db)
  const sent: Array<string> = []
  const replyId = results.find((id) => id !== undefined)
  assert.ok(replyId)
  assert.equal(results.filter(Boolean).length, 1)
  const reply = (token: string, message: { type: string }) => {
    assert.equal(token, eventId)
    if (message.type === 'text' && 'text' in message) sent.push(String(message.text))
    return Promise.resolve()
  }
  assert.equal(await processReply(inbox, reply, replyId), true)
  assert.equal(await processReply(inbox, reply, replyId), false)
  assert.deepEqual(sent, ['簽到成功。'])
  assert.deepEqual(
    (await audit())
      .filter((row) => row.eventId === eventId)
      .map(({ subject, resource, capability, action, result, groupId: itemGroupId }) => ({
        subject,
        resource,
        capability,
        action,
        result,
        groupId: itemGroupId,
      })),
    [
      {
        subject: actor,
        resource: first,
        capability: 'check-in-out',
        action: 'check-in',
        result: 'ok',
        groupId,
      },
    ],
  )

  const crossRepository = randomUUID()
  await send('簽到 ' + second.id, anotherGroup, actor, crossRepository)
  assert.equal((await audit()).find((row) => row.eventId === crossRepository)?.result, 'conflict')
  assert.equal((await activity(second.id).get()).size, 0)
  assert.equal((await db.doc('activeCheckIns/' + actor).get()).get('repositoryId'), first.id)

  const [open] = (await activity(first.id).get()).docs
  const delayed = randomUUID()
  await send('簽退 ' + first.id, groupId, actor, delayed, open.get('checkedInAt') - 1)
  assert.equal((await audit()).find((row) => row.eventId === delayed)?.result, 'conflict')
  assert.equal((await open.ref.get()).get('checkedOutAt'), undefined)

  await send('簽退 ' + first.id)
  const records = (await activity(first.id).get()).docs
  assert.equal(records.length, 1)
  assert.equal(typeof records[0].get('checkedOutAt'), 'number')
  assert.equal(records[0].get('checkInLocation'), null)
  assert.equal((await activity(second.id).get()).size, 0)

  async function expectDenied(targetId: string, status: string) {
    const currentEventId = randomUUID()
    await send('簽到 ' + targetId, groupId, actor, currentEventId)
    assert.equal((await audit()).find((row) => row.eventId === currentEventId)?.result, status)
    assert.equal((await activity(first.id).get()).size, 1)
    assert.equal((await activity(second.id).get()).size, 0)
  }

  await expectDenied(randomUUID(), 'unbound')
  await settings({
    action: 'set-capability',
    resource: first,
    groupId,
    capability: 'check-in-out',
    enabled: false,
  })
  await expectDenied(first.id, 'disabled')
  await settings({
    action: 'set-capability',
    resource: first,
    groupId,
    capability: 'check-in-out',
    enabled: true,
  })
  const owner = db.doc('accounts/' + ownerId)
  await owner.update({ members: [], directOwners: [], version: 2 })
  await expectDenied(first.id, 'forbidden')
  await owner.update({ members: [actor], directOwners: [actor], version: 3 })
  await settings({ action: 'remove', resource: second, groupId })
  await expectDenied(second.id, 'unbound')

  await db.doc('repositories/' + first.id).update({ ownerGeneration: 2 })
  await send('簽到 ' + first.id)
  assert.equal((await activity(first.id).get()).size, 1)
  assert.equal((await audit()).filter((row) => row.result === 'ok').length, 2)
})

void test('Project 管理權、配對世代與能力隔離', async (t) => {
  const db = firestoreTest(t)
  const resource = { kind: 'Project', id: 'project' } as const
  const ref = db.doc('projects/project')
  const groupId = 'C' + '1'.repeat(32)
  const run = (subject: string, action: 'inspect' | 'bind') =>
    db.runTransaction((tx) =>
      withFirestoreTransactionScope(db, tx, async (scope) => {
        const result = await resolveLineResource(scope, resource, subject)
        if (result.status !== 'ok') return result
        return manageLineGroupBinding(scope, { action, groupId, resource }, subject, {
          ...result.target,
          allowed: [],
        })
      }),
    )
  await ref.set({ ownerId: 'owner' })
  assert.equal((await run('other', 'inspect')).status, 'forbidden')
  await lineGroupBindings(db).identify('owner', groupId, Date.now())
  assert.equal((await run('owner', 'bind')).status, 'ok')
  assert.equal((await run('owner', 'bind')).status, 'conflict')
  assert.equal((await db.collection('lineGroupBindingChanges').get()).size, 1)
  await ref.delete()
  await ref.set({ ownerId: 'owner' })
  assert.deepEqual(await run('owner', 'inspect'), { status: 'ok', available: [], bindings: [] })
})
