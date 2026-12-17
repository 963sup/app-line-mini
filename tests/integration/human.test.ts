import assert from 'node:assert/strict'
import test from 'node:test'
import * as v from 'valibot'
import { stableTupleKey } from '../../src/infrastructure/persistence/firestore/stable-tuple-key.server.ts'
import { adminFirestore } from '../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { repositoryHumanActionForActor } from '../../src/bootstrap/operations/repository/index.server.ts'
import { contract } from '../../src/contexts/resource/contracts/operations/human/human.contract.ts'

void test('Human 交錯區間、本人補正與請假、跨人審核、重送及世代隔離', async () => {
  const db = adminFirestore()
  const ownerId = 'organization:' + crypto.randomUUID()
  const repositoryId = crypto.randomUUID()
  const user = crypto.randomUUID(),
    manager = crypto.randomUUID(),
    peer = crypto.randomUUID()
  const account = db.doc('accounts/' + ownerId)
  await account.set({ members: [user, manager, peer], directOwners: [manager], version: 1 })
  await db
    .doc('repositories/' + repositoryId)
    .set({ ownerId, name: 'Human', nameKey: 'human', archived: false, ownerGeneration: 0 })
  const scope = { ownerId, repositoryId, expectedOwnerGeneration: 0 }
  async function run(subject: string, action: string, fields: Record<string, unknown> = {}) {
    const input = v.parse(contract.input, {
      ...scope,
      action,
      expectedSubject: subject,
      ...(action !== 'list' && { requestId: crypto.randomUUID() }),
      ...fields,
    })
    const result = await repositoryHumanActionForActor({ subject }, input)
    return v.parse(contract.outputFor(input), result)
  }
  async function create(action: string, fields: Record<string, unknown> = {}, subject = user) {
    const result = await run(subject, action, fields)
    assert.ok('id' in result)
    return result.id
  }
  async function list(subject = user) {
    const result = await run(subject, 'list')
    assert.ok('rows' in result)
    return result.rows
  }
  assert.equal((await run(crypto.randomUUID(), 'list')).status, 'forbidden')
  assert.equal((await run(user, 'list', { expectedSubject: peer })).status, 'forbidden')
  const requestId = crypto.randomUUID()
  const movement = await create('startMovement', { requestId })
  assert.equal(await create('startMovement', { requestId }), movement)
  assert.equal((await run(user, 'startBreak', { requestId })).status, 'conflict')
  const rest = await create('startBreak')
  assert.equal((await run(user, 'endBreak', { targetId: movement })).status, 'conflict')
  assert.equal(await create('endMovement', { targetId: movement }), movement)
  assert.equal(await create('endBreak', { targetId: rest }), rest)
  const closed = await list()
  assert.equal(closed.length, 2)
  assert.deepEqual(closed.map((row) => row.id).sort(), [movement, rest].sort())
  assert.ok(closed.every((row) => row.status === 'closed'))
  assert.ok(closed[0].requestedAt >= closed[1].requestedAt)
  const period = { from: 100, until: 200, reason: 'test' }
  assert.equal((await run(user, 'requestLeave', { ...period, until: 1 })).status, 'invalid')
  const targetId = await create('requestLeave', period)
  assert.equal((await run(peer, 'approveLeave', { targetId })).status, 'forbidden')
  assert.equal((await run(manager, 'cancelLeave', { targetId })).status, 'forbidden')
  assert.deepEqual(await list(peer), [])
  const pair = await Promise.all(
    ['approveLeave', 'rejectLeave'].map((action) => run(manager, action, { targetId })),
  )
  assert.deepEqual(pair.map((r) => r.status).sort(), ['conflict', 'ok'])
  assert.equal((await run(user, 'cancelLeave', { targetId })).status, 'conflict')
  const mine = await create('requestLeave', period, manager)
  assert.equal((await run(manager, 'approveLeave', { targetId: mine })).status, 'forbidden')
  await create('cancelLeave', { targetId: mine }, manager)
  const correction = await create('correctParticipation', period)
  assert.equal((await list()).find((row) => row.id === correction)?.status, 'pending')
  assert.equal((await run(manager, 'approveLeave', { targetId: correction })).status, 'conflict')
  await create('approveCorrection', { targetId: correction }, manager)
  assert.equal((await list()).find((r) => r.id === correction)?.status, 'approved')
  assert.equal((await db.doc('activeCheckIns/' + user).get()).exists, false)
  assert.equal((await run(user, 'list', { expectedOwnerGeneration: 1 })).status, 'conflict')
  const reference = 'f'.repeat(64)
  const session = db.doc(
    'repositories/' +
      repositoryId +
      '/activityOwners/' +
      ownerId +
      '/activitySessions/' +
      reference,
  )
  const observation = { id: reference, subject: user, checkedInAt: 50, ownerGeneration: 0 }
  await session.set(observation)
  assert.equal(
    (await run(peer, 'correctParticipation', { ...period, sessionId: reference })).status,
    'forbidden',
  )
  const amendment = await create('correctParticipation', { ...period, sessionId: reference })
  await create('rejectCorrection', { targetId: amendment }, manager)
  assert.deepEqual((await session.get()).data(), observation)
  const withdrawn = await create('correctParticipation', period)
  await create('cancelCorrection', { targetId: withdrawn })
  assert.equal(
    (await run(manager, 'approveCorrection', { targetId: withdrawn })).status,
    'conflict',
  )
  assert.equal(
    (await run(user, 'correctParticipation', { ...period, until: Date.now() + 60000 })).status,
    'invalid',
  )
  const starts = await Promise.all([run(user, 'startMovement'), run(user, 'startMovement')])
  assert.deepEqual(starts.map((r) => r.status).sort(), ['conflict', 'ok'])
  assert.equal((await list()).filter((r) => r.status === 'open').length, 1)
  // Probe the source result before transport validation can discard private storage metadata.
  const root = db.collection('humanParticipation').doc(stableTupleKey([ownerId, repositoryId, 0]))
  const intervalId = await create('startBreak')
  const record = root.collection('records').doc(intervalId)
  const pointer = root.collection('active').doc(stableTupleKey([user, 'break']))
  const from = (await record.get()).get('from') as number
  await record.update({ internalOnly: 'hidden' })
  const view = await repositoryHumanActionForActor(
    { subject: user },
    { ...scope, action: 'list', expectedSubject: user },
  )
  assert.ok('rows' in view && view.rows)
  const visible = view.rows.find((row) => row.id === intervalId)
  assert.ok(visible)
  assert.equal('internalOnly' in visible, false)
  await record.update({ from: -1 })
  const end = { targetId: intervalId, requestId: crypto.randomUUID() }
  const receipt = root.collection('receipts').doc(stableTupleKey([user, end.requestId]))
  const before = (await record.get()).data()
  assert.equal((await run(user, 'endBreak', end)).status, 'conflict')
  assert.deepEqual((await record.get()).data(), before)
  assert.equal((await pointer.get()).get('id'), intervalId)
  assert.equal((await receipt.get()).exists, false)
  await record.update({ from })
  assert.equal(await create('endBreak', end), intervalId)
  assert.equal((await pointer.get()).exists, false)
  assert.equal((await receipt.get()).get('target'), intervalId)
  assert.equal((await list()).find((row) => row.id === intervalId)?.status, 'closed')
  await db.doc('repositories/' + repositoryId).update({ archived: true })
  assert.equal((await run(user, 'requestLeave', period)).status, 'conflict')
  assert.equal((await run(user, 'startMovement', { requestId })).status, 'ok')
  await account.update({ members: [manager, peer], version: 2 })
  assert.equal((await run(user, 'list')).status, 'forbidden')
})
