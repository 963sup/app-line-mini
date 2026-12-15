import { withFirestoreTransactionScope } from '../../src/infrastructure/integrations/firebase-admin/firestore/transaction-scope.server.ts'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import test from 'node:test'
import { lineGroupBindings } from '../../src/infrastructure/persistence/account/firestore/line-group-bindings.server.ts'
import { sendLineDelivery } from '../../src/bootstrap/operations/line-messaging/line-delivery.server.ts'
import { repositoryEventSubscribers } from '../../src/bootstrap/events/repository-event-bus.server.ts'
import { firestoreEventBus } from '../../src/infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import { handleGroupEvents } from '../../src/infrastructure/integrations/line/messaging/group/group-events.ts'
import { receive } from '../../src/infrastructure/integrations/line/messaging/webhook/receive.server.ts'
import type { IssueClosed } from '../../src/contexts/repository/contracts/index.ts'
import { firestoreTest } from '../support/firestore.ts'

void test('LINE 群組須經驗簽及確認，重送不重複投遞，離群後取消待送通知', async (t) => {
  const db = firestoreTest(t)
  const bindings = lineGroupBindings(db)
  const repositoryId = 'repo'
  const ownerId = 'organization:sample'
  const groupId = 'C' + '1'.repeat(32)
  await db.doc('repositories/repo').set({ ownerId, visibility: { visible: true }, archived: false })
  const userId = 'U' + '1'.repeat(32)
  const event = {
    type: 'message',
    mode: 'active',
    timestamp: Date.now(),
    replyToken: 'reply',
    source: { type: 'group', groupId, userId },
    message: {
      type: 'text',
      text: '@Bot 查詢群組 ID',
      mention: { mentionees: [{ type: 'user', isSelf: true, index: 0, length: 4 }] },
    },
  }
  const body = JSON.stringify({ destination: 'bot', events: [event] })
  const signature = createHmac('sha256', 'secret').update(body).digest('base64')
  const webhook = (inputSignature: string) =>
    receive(
      new Request('https://app.test/api/line/webhook', {
        method: 'POST',
        headers: { 'x-line-signature': inputSignature },
        body,
      }),
      'secret',
      [],
      () => {},
      (payload) =>
        handleGroupEvents(payload, '查詢群組 ID', {
          identify: (id, sender, timestamp) => {
            assert.equal(sender, userId)
            return bindings.identify('owner', id, timestamp)
          },
          leave: bindings.leave.bind(bindings),
        }),
    )
  const resource = { kind: 'Repository', id: repositoryId } as const
  const bind = (subject: string) => {
    const now = Date.now()
    return db.runTransaction((tx) =>
      bindings.bind(
        tx,
        {
          resource,
          ownerId,
          incarnation: '0',
          subject,
          groupId,
          capabilities: { 'issue-closed': now },
        },
        now,
      ),
    )
  }
  assert.equal((await webhook('invalid')).status, 403)
  assert.equal(await bind('owner'), false)
  assert.equal((await webhook(signature)).status, 200)
  assert.equal((await webhook(signature)).status, 200)
  assert.equal(await bind('another-user'), false)

  const bus = firestoreEventBus(db, repositoryEventSubscribers)
  const issue: IssueClosed = {
    type: 'issue.closed',
    id: 'first',
    repositoryId,
    issueId: 'i',
    number: 1,
    version: 2,
    actorId: 'owner',
    occurredAt: Date.now(),
    reason: 'completed',
  }
  const publish = async (inputEvent: IssueClosed) => {
    await db.runTransaction((tx) =>
      withFirestoreTransactionScope(db, tx, (scope) => bus.publish(scope, inputEvent)),
    )
    assert.equal(await bus.dispatch(inputEvent), 0)
  }
  await publish(issue)
  assert.equal((await db.collection('lineDeliveries').get()).size, 0)
  assert.equal(await bind('owner'), true)
  const closure = { ...issue, id: 'second', occurredAt: Date.now() }
  await publish(closure)
  assert.equal(await bus.dispatch(closure), 0)
  const pushed: Array<string> = []
  const bot = {
    pushMessage(request: { to: string; messages: Array<unknown> }) {
      return Promise.try(() => {
        assert.equal(request.to, groupId)
        assert.match(JSON.stringify(request.messages), /\/issues\/1/)
        pushed.push(request.to)
        return { sentMessages: [] }
      })
    },
    multicast() {
      return Promise.resolve({})
    },
    broadcast() {
      return Promise.resolve({})
    },
    narrowcast() {
      return Promise.resolve({})
    },
  } as Parameters<typeof sendLineDelivery>[1]
  assert.ok(typeof bot === 'object')
  const contenders = await Promise.all([sendLineDelivery(db, bot), sendLineDelivery(db, bot)])
  assert.deepEqual(
    contenders.sort((left, right) => Number(left) - Number(right)),
    [false, true],
  )
  assert.deepEqual(pushed, [groupId])

  await publish({ ...closure, id: 'archived-before-send' })
  const repository = db.doc('repositories/' + repositoryId)
  assert.equal(
    await sendLineDelivery(db, async () => {
      await repository.update({ archived: true })
      return bot
    }),
    true,
  )
  assert.deepEqual(pushed, [groupId])
  await repository.update({ archived: false })

  await publish({ ...closure, id: 'third' })
  await bindings.leave(groupId, Date.now())
  assert.equal(await sendLineDelivery(db, bot), true)
  assert.deepEqual(pushed, [groupId])
  await db.runTransaction(async (tx) => {
    const [binding] = await bindings.list(resource, tx)
    assert.equal(await bindings.isPresent(binding, tx), false)
  })
  assert.equal(
    (await db.collection('lineDeliveries').where('state', '==', 'rejected').get()).size,
    2,
  )
})

void test('群聊僅處理 LINE 確認的機器人標註，私聊與離群事件照常處理', async () => {
  const groupId = 'C' + '1'.repeat(32)
  const command = '查詢群組 ID'
  const group = { type: 'group', groupId, userId: 'U' + '1'.repeat(32) }
  const mention = { type: 'user', index: 0, length: 4 }
  const message = (id: string, source: object, text: string, mentionee?: object) => ({
    type: 'message',
    mode: 'active',
    timestamp: 1,
    webhookEventId: id,
    replyToken: id,
    source,
    message: { type: 'text', text, ...(mentionee && { mention: { mentionees: [mentionee] } }) },
  })
  const body = JSON.stringify({
    destination: 'bot',
    events: [
      message('plain', group, command),
      message('typed', group, '@Bot ' + command),
      message('other', group, '@Bot ' + command, { ...mention, isSelf: false }),
      message('self', group, '@Bot ' + command, { ...mention, isSelf: true }),
      message('private', { type: 'user', userId: 'user' }, command),
      { type: 'leave', mode: 'active', timestamp: 2, source: group },
    ],
  })
  const signature = createHmac('sha256', 'secret').update(body).digest('base64')
  const jobs: Array<string> = []
  const captured: Array<string> = []
  const left: Array<string> = []
  const response = await receive(
    new Request('https://app.test/api/line/webhook', {
      method: 'POST',
      headers: { 'x-line-signature': signature },
      body,
    }),
    'secret',
    [{ text: command, publicReply: 'ok', conversations: ['group', 'user'] }],
    (batch) => {
      jobs.push(...batch.jobs.map(({ eventId }) => eventId))
    },
    (payload) =>
      handleGroupEvents(payload, '查詢群組 ID', {
        identify(value) {
          return Promise.try(() => {
            captured.push(value)
          })
        },
        leave(id) {
          return Promise.try(() => {
            left.push(id)
          })
        },
      }),
  )
  assert.equal(response.status, 200)
  assert.deepEqual(jobs, ['self', 'private'])
  assert.deepEqual(captured, [groupId])
  assert.deepEqual(left, [groupId])
})
