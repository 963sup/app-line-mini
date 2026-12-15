import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createDeliveryAttempt,
  summarizeDeliveryAttempts,
} from '../../domain/actions/delivery-attempt.ts'
import { addVisit, summarizeTraffic } from '../../domain/traffic/traffic.ts'
import {
  communityActivity,
  summarizeDiscussionContributions,
} from '../../domain/discussion/contribution-insights.ts'
import { communityStandards } from '../../domain/commits/community-standards.ts'
import { createCommit } from '../../domain/commits/commit.ts'
import { publicMetrics } from '../../domain/actions/public-metrics.ts'
import type { ManualRun } from '../../domain/actions/manual-workflow.ts'
import {
  reviewDependencies,
  summarizeDependencies,
} from '../../domain/issue-relation-graph/dependency-insights.ts'
import { internalClosureWorkflow, summarizeRunMetrics } from '../../domain/actions/run-metrics.ts'

const now = Date.UTC(2026, 11, 12, 12)
const day = '2026-12-12'
void test('traffic counts observed visits, deduplicates requests and daily visitors, and never guesses missing dates', () => {
  const empty = { day, visits: [], limited: false }
  const visit = { id: 'a', visitor: 'u', section: 'discussions' } as const
  const one = addVisit(empty, visit)
  assert.equal(one.status, 'ok')
  assert.equal(addVisit(one.day, visit).day, one.day)
  assert.equal(addVisit(one.day, { ...visit, section: 'content' }).status, 'conflict')
  const two = addVisit(one.day, { ...visit, id: 'b', section: 'content' })
  const stats = summarizeTraffic([two.day], now)
  assert.deepEqual(stats.daily.at(-1), { day, views: 2, unique: 1, discussions: 1, limited: false })
  assert.equal(stats.daily[0].views, null)
  assert.deepEqual(stats.breakdown[0].sources, [{ source: 'unknown', count: 2, unique: 1 }])
  assert.equal(stats.breakdown[0].sections[0].unique, 1)
  assert.deepEqual(stats.sources, [{ source: 'unknown', count: 2 }])
  assert.equal(addVisit(one.day, { ...visit, source: 'github' }).status, 'conflict')
  assert.deepEqual(stats.sections, [
    { section: 'content', count: 1 },
    { section: 'discussions', count: 1 },
  ])
  const full = {
    day,
    visits: Array.from({ length: 999 }, (_, i) => ({ ...visit, id: String(i) })),
    limited: false,
  }
  const capped = addVisit(full, { ...visit, id: 'last' })
  assert.equal(capped.day.limited, true)
  assert.equal(addVisit(capped.day, { ...visit, id: 'overflow' }).status, 'limit')
  assert.equal(addVisit(capped.day, { ...visit, id: 'overflow' }).day, capped.day)
})
void test('community first observed participation uses history outside the selected period and ignores missing metadata', () => {
  const stats = summarizeDiscussionContributions(
    [
      { kind: 'discussion', authorId: 'old', createdAt: now - 30 * 86400000 },
      { kind: 'comment', authorId: 'old', createdAt: now },
      { kind: 'discussion', authorId: 'new', createdAt: now },
      { kind: 'comment', authorId: 'new', createdAt: now },
      { kind: 'discussion', authorId: 'unknown' },
    ],
    now,
  )
  assert.equal(stats.unknown, 1)
  assert.deepEqual(stats.daily.at(-1), {
    day,
    discussions: 1,
    comments: 2,
    contributors: 2,
    first: 1,
  })
})
void test('standards presence is derived from non-empty named default-branch documents', () => {
  const commit = createCommit(
    {
      id: 'c',
      repositoryId: 'r',
      rootRepositoryId: 'r',
      authorId: 'u',
      committedAt: now,
      message: 'docs',
      snapshot: [
        {
          kind: 'data',
          resourceId: 'README.md',
          sourceRepositoryId: 'r',
          revisionId: 'c',
          content: 'Documentation',
        },
        {
          kind: 'data',
          resourceId: 'LICENSE',
          sourceRepositoryId: 'r',
          revisionId: 'c',
          content: '  ',
        },
      ],
    },
    null,
  )!
  const result = communityStandards(commit, 'description')
  assert.deepEqual(
    result.filter((r) => r.present).map((r) => r.name),
    ['Description', 'README'],
  )
})
void test('direct dependency direction distinguishes blockers and dependents', () => {
  const a = { repositoryId: 'a', ownerId: 'u', number: 1, title: 'A' }
  const b = { repositoryId: 'b', ownerId: 'u', number: 2, title: 'B' }
  const edge = { source: a, target: b }
  assert.deepEqual(summarizeDependencies('b', [edge]), { dependencies: [edge], dependents: [] })
  assert.deepEqual(summarizeDependencies('a', [edge]), { dependencies: [], dependents: [edge] })
})
void test('run metrics use only real measured internal receipts and preserve unknown legacy timing', () => {
  const result = summarizeRunMetrics(
    [
      {
        workflow: internalClosureWorkflow,
        occurredAt: now - 100,
        startedAt: now - 80,
        recordedAt: now - 50,
      },
      { workflow: internalClosureWorkflow, occurredAt: now - 200 },
      { workflow: 'other', occurredAt: now },
      { workflow: internalClosureWorkflow, occurredAt: now - 8 * 86400000 },
    ],
    1,
    now,
  )
  assert.equal(result.count, 2)
  assert.equal(result.pending, 1)
  assert.equal(result.measured, 1)
  assert.equal(result.averageQueueMs, 20)
  assert.equal(result.averageProcessingMs, 30)
  assert.equal(summarizeRunMetrics([], 0, now).averageProcessingMs, null)
})

void test('delivery attempts report actual error outcomes separately from durable success latency', () => {
  const base = {
    id: 'attempt',
    repositoryId: 'r',
    eventId: 'event',
    workflow: internalClosureWorkflow,
    triggeredAt: now - 100,
    startedAt: now - 90,
    observedAt: now - 60,
  }
  const success = createDeliveryAttempt({ ...base, outcome: 'success' })!
  const failed = createDeliveryAttempt({ ...base, id: 'failed', outcome: 'delivery-error' })!
  assert.equal(createDeliveryAttempt({ ...base, outcome: 'success', startedAt: now }), undefined)
  assert.deepEqual(
    summarizeDeliveryAttempts(
      [
        { ...success, persistedAt: now - 50 },
        { ...failed, persistedAt: now - 10 },
      ],
      now - 100,
      now + 1,
    ),
    {
      attempts: 2,
      successes: 1,
      errors: 1,
      errorRate: 0.5,
      measured: 2,
      errorMs: 30,
      totalMs: 70,
      averageMs: 35,
    },
  )
})

void test('public attempts separate cancellation, retry identity and unknown timing', () => {
  const run: ManualRun = {
    workflow: 'snapshot-inventory',
    workflowVersion: 1,
    ownerId: 'o',
    ownerGeneration: 1,
    trigger: {
      type: 'workflow_dispatch',
      id: 'r',
      repositoryId: 'repo',
      actorId: 'a',
      occurredAt: now - 100,
      ref: 'main',
      commitId: 'c',
    },
    conclusion: 'success',
    attempts: [
      {
        number: 1,
        actorId: 'a',
        queuedAt: now - 100,
        startedAt: now - 90,
        completedAt: now - 50,
        status: 'completed',
        conclusion: 'failure',
      },
      {
        number: 2,
        actorId: 'a',
        queuedAt: now - 40,
        completedAt: now - 35,
        status: 'completed',
        conclusion: 'cancelled',
      },
      {
        number: 3,
        actorId: 'a',
        queuedAt: now - 20,
        startedAt: now - 10,
        completedAt: now,
        status: 'completed',
        conclusion: 'success',
      },
    ],
  }
  const simultaneous = {
    ...run,
    attempts: run.attempts.map((at) => ({ ...at, queuedAt: now - 100 })),
  }
  const earlierId = { ...simultaneous, trigger: { ...run.trigger, id: 'a' } }
  for (const input of [
    [simultaneous, earlierId],
    [earlierId, simultaneous],
  ])
    assert.deepEqual(
      publicMetrics(input, now, 7).entries.map(({ id, at }) => id + at.number),
      ['a3', 'a2', 'a1', 'r3', 'r2', 'r1'],
    )
  const stats = publicMetrics([run], now, 7)
  assert.equal(stats.runs, 1)
  assert.equal(stats.retries, 1)
  assert.equal(stats.failRate, 0.5)
  assert.equal(stats.queue, 10)
  assert.equal(stats.elapsed, 50)
  assert.equal(stats.failedMs, 40)
  assert.equal(publicMetrics([run], now, 7, '', 'cancelled').average, null)
  assert.equal(publicMetrics([run], now + 8 * 86400000, 7).entries.length, 0)
})
void test('visible dependency checks deduplicate edges and detect indirect loops', () => {
  const point = (number: number) => ({
    repositoryId: 'r',
    ownerId: 'o',
    number,
    title: 'item',
    state: 'open' as const,
  })
  const edges = [1, 2, 3].map((n) => ({ source: point(n), target: point((n % 3) + 1) }))
  const checks = reviewDependencies([...edges, edges[0]])
  assert.equal(checks.length, 3)
  assert.ok(checks.every((c) => c.cycle && c.blocked))
  assert.ok(reviewDependencies(edges.slice(0, 2)).every((c) => !c.cycle))
})

void test('community participants deduplicate across sources and respect prior history', () => {
  const a = { authorId: 'a', createdAt: now },
    b = { authorId: 'b', createdAt: now }
  assert.deepEqual(
    communityActivity(
      [{ day }],
      { discussion: [a], issues: [a, b, { authorId: 'a', createdAt: now - 86400000 }], pulls: [b] },
      now,
    ),
    [{ day, discussion: 1, issues: 2, pulls: 1, contributors: 2, first: 1 }],
  )
})
