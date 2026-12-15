import assert from 'node:assert/strict'
import test from 'node:test'
import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreSourceInsights } from '../../../../../bootstrap/dependencies/repository/firestore/source-insights.server.ts'
import { readSourceInsights } from '../../../application/queries/insights/read-insights.ts'
import { observeVisit } from '../../../application/commands/traffic/observe-visit.ts'
import { contract as readContract } from '../../../contracts/operations/insights/read-source-insights.contract.ts'
import { contract as observeContract } from '../../../contracts/operations/traffic/observe-visit.contract.ts'
import { firestoreIssues } from '../../../../../bootstrap/dependencies/repository/firestore/issue.server.ts'
import { firestoreEventBus } from '../../../../../infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import { repositoryEventSubscribers } from '../../../../../bootstrap/events/repository-event-bus.server.ts'
import { firestoreDiscussions } from '../../../../../bootstrap/dependencies/repository/firestore/discussions.server.ts'

void test('named insight operations derive actual authorized source facts, retain observation identity and reject revoked access', async (t) => {
  const db = firestoreTest(t)
  const repositoryId = randomUUID()
  const otherId = randomUUID()
  const owner = 'owner'
  const scope = { subject: owner, ownerId: owner, repositoryId }
  const repo = db.doc('repositories/' + repositoryId)
  const other = db.doc('repositories/' + otherId)
  await Promise.all([
    repo.set({
      ownerId: owner,
      name: 'Root',
      archived: false,
      directRoles: [{ uid: 'reader', role: 'read' }],
    }),
    other.set({
      ownerId: 'other',
      name: 'Other',
      archived: false,
      directRoles: [{ uid: owner, role: 'read' }],
    }),
    db.doc('users/' + owner).set({ displayName: 'Owner' }),
    db.doc('users/reader').set({ displayName: 'Reader' }),
  ])
  const store = firestoreSourceInsights(db)
  const now = Date.now()
  const read = async (
    section: 'community' | 'traffic' | 'dependency' | 'actions',
    subject = owner,
  ) => {
    const input = v.parse(readContract.input, { ...scope, subject, section })
    return v.parse(
      readContract.output,
      await readSourceInsights(subject, input, store, now + 10_000),
    )
  }
  const visit = v.parse(observeContract.input, {
    source: 'github',
    ...scope,
    requestId: randomUUID(),
    section: 'discussions',
  })
  const record = (input: typeof visit, actor = input.subject) =>
    observeVisit(actor, input, store, now)
  assert.deepEqual(await record(visit), { status: 'ok' })
  assert.deepEqual(await Promise.all([record(visit), record(visit)]), [
    { status: 'ok' },
    { status: 'ok' },
  ])
  assert.deepEqual(await record({ ...visit, section: 'content' }), { status: 'conflict' })
  assert.deepEqual(await record({ ...visit, subject: 'stranger' }), { status: 'not-found' })
  assert.deepEqual(await record(visit, 'stranger'), { status: 'forbidden' })
  assert.deepEqual(
    await record({
      ...visit,
      requestId: randomUUID(),
      subject: 'reader',
      source: 'line',
      section: 'content',
    }),
    { status: 'ok' },
  )
  const traffic = await read('traffic')
  assert.ok(traffic.status === 'ok' && traffic.section === 'traffic')
  assert.deepEqual(traffic.sources, [
    { source: 'github', count: 1 },
    { source: 'line', count: 1 },
  ])
  assert.equal(
    v.safeParse(observeContract.input, { ...visit, source: 'https://example.com/private' }).success,
    false,
  )
  assert.equal(traffic.daily.at(-1)?.views, 2)
  assert.equal(traffic.daily.at(-1)?.unique, 2)
  assert.equal(traffic.daily.at(-1)?.discussions, 1)
  assert.equal((await read('traffic', 'reader')).status, 'forbidden')
  const saved = (await db.collection('repositoryTrafficDays').get()).docs[0].data()
  assert.equal(saved.visits.length, 2)
  assert.ok(saved.visits.every((item: { visitor: string }) => item.visitor.length === 64))
  assert.ok(!JSON.stringify(saved.visits).includes('"owner"'))
  // A real discussion creation writes immutable author and time, not lastActivityAt alone.
  const discussions = firestoreDiscussions(db, {
    repositoryId,
    ownerId: owner,
    ownerVersion: null,
    subject: owner,
  })
  await db
    .doc('discussionCategories/category')
    .set({ repositoryId, name: 'General', format: 'open' })
  assert.equal(
    await discussions.submit({
      action: 'start',
      id: 'd',
      categoryId: 'category',
      title: 'Topic',
      body: 'Body',
    }),
    true,
  )
  const discussion = await db.doc('discussions/d').get()
  assert.equal(typeof discussion.get('createdAt'), 'number')
  await db.doc('discussions/d/comments/c').set({ authorId: owner, createdAt: now, body: 'Comment' })
  await db.doc('discussions/legacy').set({ repositoryId, authorId: 'unknown', lastActivityAt: now })
  const community = await read('community', 'reader')
  assert.ok(community.status === 'ok' && community.section === 'community')
  assert.equal(community.unknown, 1)
  assert.equal(community.daily.at(-1)?.discussions, 1)
  assert.equal(community.daily.at(-1)?.comments, 1)
  assert.equal(community.activity.at(-1)?.contributors, 1)
  assert.equal(community.activity.at(-1)?.discussion, 2)
  assert.equal(community.daily.at(-1)?.contributors, 1)
  assert.equal(community.traffic.at(-1)?.discussions, 1)
  await db.doc('issues/source').set({ repositoryId: otherId, number: 1, title: 'Blocker' })
  await db.doc('issues/target').set({ repositoryId, number: 2, title: 'Target' })
  await db.doc('issueRelations/relation').set({
    kind: 'blocks',
    sourceRepositoryId: otherId,
    targetRepositoryId: repositoryId,
    sourceId: 'source',
    targetId: 'target',
  })
  const dependencies = await read('dependency')
  assert.ok(dependencies.status === 'ok' && dependencies.section === 'dependency')
  assert.equal(dependencies.dependencies[0]?.source.title, 'Blocker')
  assert.equal(dependencies.dependents.length, 0)
  const hidden = await read('dependency', 'reader')
  assert.ok(hidden.status === 'ok' && hidden.section === 'dependency')
  assert.equal(hidden.dependencies.length, 0)
  await other.update({ directRoles: [] })
  const revoked = await read('dependency')
  assert.ok(revoked.status === 'ok' && revoked.section === 'dependency')
  assert.equal(revoked.dependencies.length, 0)
  // Actual issue-closure subscriber produces a durable receipt with measured start.
  const issues = firestoreIssues(db).commands(
    { id: repositoryId, ownerId: owner, subject: owner, ownerVersion: null },
    firestoreEventBus(db, repositoryEventSubscribers),
  )
  const issue = await issues.create(randomUUID(), 'Measure')
  assert.ok(issue)
  assert.ok(await issues.change(issue.id, 1, { action: 'close', reason: 'completed' }))
  const actions = await read('actions')
  assert.ok(actions.status === 'ok' && actions.section === 'actions')
  assert.equal(actions.count, 1)
  assert.equal(actions.measured, 1)
  assert.equal(actions.deliveryAttempts.successes, 1)
  assert.equal(actions.deliveryAttempts.errors, 0)
  assert.ok(actions.averageQueueMs !== null && actions.averageQueueMs >= 0)
  assert.ok(actions.averageProcessingMs !== null && actions.averageProcessingMs >= 0)
  assert.equal((await read('actions', 'reader')).status, 'forbidden')
  const subscriber = repositoryEventSubscribers.find((s) => s.name === 'repository-actions')!
  const failing = firestoreEventBus(db, [
    {
      ...subscriber,
      type: 'issue.closed',
      handle() {
        throw new Error('injected Actions subscriber error')
      },
    },
  ])
  const source = firestoreIssues(db).commands(
    { id: repositoryId, ownerId: owner, subject: owner, ownerVersion: null },
    failing,
  )
  const failedIssue = await source.create(randomUUID(), 'Retryable')
  assert.ok(failedIssue)
  assert.ok(await source.change(failedIssue.id, 1, { action: 'close', reason: 'completed' }))
  const failed = await read('actions')
  assert.ok(failed.status === 'ok' && failed.section === 'actions')
  assert.equal(failed.deliveryAttempts.errors, 1)
  assert.equal(failed.pending, 1)
  assert.equal(failed.count, 1)
  assert.equal(await firestoreEventBus(db, repositoryEventSubscribers).retryPending(), 0)
  const recovered = await read('actions')
  assert.ok(recovered.status === 'ok' && recovered.section === 'actions')
  assert.equal(recovered.count, 2)
  assert.equal(recovered.deliveryAttempts.successes, 2)
  assert.equal(recovered.deliveryAttempts.errors, 1)
  assert.equal(recovered.deliveryAttempts.errorRate, 1 / 3)
  assert.equal(recovered.pending, 0)
  await repo.update({ directRoles: [] })
  assert.equal((await read('community', 'reader')).status, 'not-found')
  assert.equal(
    (await record({ ...visit, subject: 'reader', requestId: randomUUID() })).status,
    'not-found',
  )
  await repo.update({ ownerId: 'new-owner', ownerGeneration: 1 })
  assert.equal((await read('community')).status, 'not-found')
})

void test('Community keeps recent issue events ahead of older IDs and excludes future changes before applying its cap', async (t) => {
  const db = firestoreTest(t)
  const now = Date.UTC(2026, 1, 10, 12)
  const repo = db.doc('repositories/r')
  await repo.set({ ownerId: 'owner' })
  const events = repo.collection('events')
  const batch = db.batch()
  const issue = { type: 'issue.created', resourceKind: 'issue', actorId: 'author' }
  for (let i = 0; i < 500; i++)
    batch.set(events.doc('a' + i), { ...issue, occurredAt: now - 30 * 86_400_000 })
  await batch.commit()
  await events.doc('z').set({ ...issue, actorId: 'new', occurredAt: now })
  const read = async () => {
    const result = await readSourceInsights(
      'owner',
      {
        subject: 'owner',
        ownerId: 'owner',
        repositoryId: 'r',
        section: 'community',
      },
      firestoreSourceInsights(db),
      now,
    )
    assert.ok(result.status === 'ok' && result.section === 'community')
    return result
  }
  const summary = await read()
  assert.equal(summary.limited, true)
  assert.equal(summary.activity.at(-1)?.issues, 1)
  await events.doc('a0').delete()
  await events.doc('future').set({ ...issue, occurredAt: now + 1 })
  const complete = await read()
  assert.equal(complete.limited, false)
  assert.equal(complete.activity.at(-1)?.issues, 1)
})
