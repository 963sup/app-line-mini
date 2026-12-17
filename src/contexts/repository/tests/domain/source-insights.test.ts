import { contributionInterval } from '../../domain/contribution/period.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createDeliveryAttempt,
  summarizeDeliveryAttempts,
} from '../../domain/actions/delivery-attempt.ts'
import { addVisit, trafficBucket, trafficWindow } from '../../domain/traffic/traffic.ts'
import {
  communityActivity,
  summarizeDiscussionContributions,
} from '../../domain/discussion/contribution-insights.ts'
import { communityStandards, securityPolicies } from '../../domain/commits/community-standards.ts'
import { createCommit } from '../../domain/commits/commit.ts'
import { publicMetrics } from '../../domain/actions/public-metrics.ts'
import { finishRun, queueRun, retryRun } from '../../domain/actions/manual-workflow.ts'
import type { ManualRun } from '../../domain/actions/manual-workflow.ts'
import {
  dependencyEndpoint,
  reviewDependencies,
  summarizeDependencies,
} from '../../domain/issue-relation-graph/dependency-insights.ts'
import {
  actionWindow,
  internalClosureWorkflow,
  summarizeRunMetrics,
} from '../../domain/actions/run-metrics.ts'

const now = Date.UTC(2026, 11, 12, 12)
const day = '2026-12-12'
void test('traffic counts observed visits, deduplicates requests and caps the daily bucket', () => {
  const empty = { day, visits: [], limited: false }
  const visit = { id: 'a', visitor: 'u', section: 'discussions' } as const
  const one = addVisit(empty, visit)
  assert.equal(one.status, 'ok')
  assert.equal(addVisit(one.day, visit).day, one.day)
  assert.equal(addVisit(one.day, { ...visit, section: 'content' }).status, 'conflict')
  const two = addVisit(one.day, { ...visit, id: 'b', section: 'content' })
  assert.equal(addVisit(one.day, { ...visit, source: 'github' }).status, 'conflict')
  assert.equal(two.day.visits.length, 2)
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
  const policy = {
    kind: 'data',
    resourceId: 'Security.MD',
    sourceRepositoryId: 'r',
    revisionId: 'c',
    content: 'Private contact',
  } as const
  const updated = {
    ...commit,
    snapshot: [
      ...commit.snapshot,
      policy,
      { ...policy, resourceId: 'SECURITY', content: '  ' },
      { ...policy, resourceId: 'SECURITY.md.bak' },
    ],
  }
  assert.deepEqual(securityPolicies(undefined), [])
  assert.deepEqual(securityPolicies(updated), [{ name: 'Security.MD', content: 'Private contact' }])
  assert.equal(
    communityStandards(updated, undefined).find((row) => row.name === 'Security policy')?.present,
    true,
  )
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
    actionWindow(now),
  )
  assert.equal(result.count, 2)
  assert.equal(result.pending, 1)
  assert.equal(result.measured, 1)
  assert.equal(result.averageQueueMs, 20)
  assert.equal(result.averageProcessingMs, 30)
  assert.equal(summarizeRunMetrics([], 0, actionWindow(now)).averageProcessingMs, null)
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
  for (const broken of [NaN, Infinity]) {
    const failed = run.attempts[0]
    const badStart = publicMetrics(
      [{ ...run, attempts: [{ ...failed, startedAt: broken }] }],
      now,
      7,
    )
    assert.equal(badStart.failed, 1)
    assert.equal(badStart.queue, null)
    assert.equal(badStart.average, null)
    const badEnd = publicMetrics(
      [{ ...run, attempts: [{ ...failed, completedAt: broken }] }],
      now,
      7,
    )
    assert.equal(badEnd.queue, 10)
    assert.equal(badEnd.failedMs, null)
    assert.equal(badEnd.elapsed, null)
  }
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

void test('貢獻明細採 UTC 日或月與查詢區間的交集，跨年與閏日不重算', () => {
  const leapDayNow = Date.UTC(2024, 1, 29, 18)
  const interval = (date: string, year = 2024) => contributionInterval(date, year, leapDayNow)
  assert.deepEqual(interval('2024-02-29'), {
    from: Date.UTC(2024, 1, 29),
    until: Date.UTC(2024, 2, 1),
  })
  assert.deepEqual(interval('2024-02'), { from: Date.UTC(2024, 1, 1), until: Date.UTC(2024, 2, 1) })
  assert.deepEqual(interval('2023-12', 2023), {
    from: Date.UTC(2023, 11, 1),
    until: Date.UTC(2024, 0, 1),
  })
  assert.deepEqual(interval('1970-01-01', 1970), { from: 0, until: 86400000 })
  assert.deepEqual(contributionInterval('2024-02', undefined, Date.UTC(2024, 1, 10)), {
    from: Date.UTC(2024, 1, 1),
    until: Date.UTC(2024, 1, 11),
  })
  assert.equal(interval('2024-03'), undefined)
  assert.equal(interval('2023-12-31'), undefined)
  for (const date of [
    '2023-02-29',
    '2024-02-30',
    '2024-1',
    '2024-00',
    '2024-13',
    '2024-02-29T00:00Z',
  ])
    assert.throws(() => interval(date), /無效的日期/)
  assert.throws(() => interval('2024-01', 2025), /無效的年度/)
})

void test('流量的最後可見日與到期時間一致，Actions 依觸發時刻計算最近七天', () => {
  const bucket = trafficBucket(now)
  assert.equal(bucket.day, day)
  assert.equal(bucket.expiresAt, Date.UTC(2026, 11, 26))
  assert.equal(trafficWindow(bucket.expiresAt - 1)[0], day)
  assert.ok(!trafficWindow(bucket.expiresAt).includes(day))
  const window = actionWindow(now)
  const first = Date.UTC(2026, 11, 5, 12)
  assert.deepEqual(window, { from: first, until: now + 1 })
  const workflow = internalClosureWorkflow
  const stats = summarizeRunMetrics(
    [
      { workflow, occurredAt: first - 1 },
      { workflow, occurredAt: first, startedAt: first, recordedAt: Infinity },
      { workflow, occurredAt: now, startedAt: now, recordedAt: now },
      { workflow, occurredAt: now + 1 },
    ],
    0,
    window,
  )
  assert.equal(stats.count, 2)
  assert.equal(stats.measured, 1)
  assert.equal(stats.daily[0].averageProcessingMs, null)
  assert.equal(stats.averageProcessingMs, 0)
})

void test('attempt clocks stay ordered and representable from dispatch through rerun', () => {
  const dispatch = {
    id: 'r',
    repositoryId: 'repo',
    actorId: 'a',
    at: 1,
    ref: 'main',
    commitId: 'c',
    ownerId: 'owner',
    ownerGeneration: 0,
  }
  const run = queueRun(dispatch)
  assert.ok(run)
  const cancel = { conclusion: 'cancelled', log: 'cancelled' } as const
  const done = finishRun(run, 1, 2, cancel)
  assert.ok(done)
  assert.ok(retryRun(done, 'a', 2))
  assert.equal(retryRun(done, 'a', 1), undefined)
  for (const at of [NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER]) {
    assert.equal(queueRun({ ...dispatch, at }), undefined)
    assert.equal(finishRun(run, 1, at, cancel), undefined)
    assert.equal(finishRun(run, 1, 2, { ...cancel, startedAt: at }), undefined)
    assert.equal(retryRun(done, 'a', at), undefined)
  }
})

void test('dependency endpoints must belong to the authorized repository and preserve unknown state', () => {
  const issue = { repositoryId: 'r', number: 1, title: 'One' }
  const visible = { ...issue, ownerId: 'o' }
  assert.equal(dependencyEndpoint('r', 'o', undefined), undefined)
  assert.equal(dependencyEndpoint('other', 'o', issue), undefined)
  assert.deepEqual(dependencyEndpoint('r', 'o', issue), visible)
  assert.deepEqual(dependencyEndpoint('r', 'o', { ...issue, closeReason: null }), {
    ...visible,
    state: 'open',
  })
  assert.deepEqual(dependencyEndpoint('r', 'o', { ...issue, closeReason: 'completed' }), {
    ...visible,
    state: 'closed',
  })
})
