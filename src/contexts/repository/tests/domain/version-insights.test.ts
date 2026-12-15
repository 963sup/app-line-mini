import assert from 'node:assert/strict'
import test from 'node:test'
import { countLineChanges } from '../../domain/commits/line-changes.ts'
import { initialVersionState } from '../../domain/repository/version-state.ts'
import { createBranch } from '../../domain/branches/branch.ts'
import { createPullRequest, mergePullRequest } from '../../domain/pull/pull-request.ts'
import { createCommit } from '../../domain/commits/commit.ts'
import type { Commit } from '../../domain/commits/commit.ts'
import {
  summarizeVersionHistory,
  summarizeVersionPulse,
  versionGraph,
  versionWindow,
} from '../../domain/commits/version-insights.ts'

void test('weekly version insights count reachable facts, not other branch heads or guessed history', () => {
  const root = 'repo'
  const initial = createCommit(
    {
      id: 'a',
      repositoryId: root,
      rootRepositoryId: root,
      authorId: 'u',
      committedAt: Date.UTC(2026, 11, 6),
      message: 'init',
      snapshot: [],
    },
    null,
  )!
  const b = createCommit(
    {
      ...initial,
      id: 'b',
      authorId: 'v',
      committedAt: Date.UTC(2026, 11, 7),
      snapshot: [
        {
          kind: 'data',
          resourceId: 'doc',
          sourceRepositoryId: root,
          revisionId: 'b',
          content: 'first',
        },
      ],
    },
    initial,
  )!
  const c = createCommit(
    { ...initial, id: 'c', authorId: 'v', committedAt: Date.UTC(2026, 11, 13), snapshot: [] },
    b,
  )!
  const other = createCommit({ ...initial, id: 'other', snapshot: [] }, initial)!
  const commits: Array<Commit> = [initial, b, c, other]
  const period = { from: Date.UTC(2026, 10, 29), until: Date.UTC(2026, 11, 27) }
  const stats = summarizeVersionHistory(commits, c.id, period)!
  assert.equal(stats.coverageStart, initial.committedAt)
  assert.equal(stats.from, initial.committedAt)
  assert.deepEqual(
    stats.weeks.map((w) => [w.count, w.added, w.removed, w.days]),
    [
      [2, 1, 0, [1, 1, 0, 0, 0, 0, 0]],
      [1, 0, 1, [1, 0, 0, 0, 0, 0, 0]],
      [0, 0, 0, [0, 0, 0, 0, 0, 0, 0]],
    ],
  )
  assert.deepEqual(
    stats.authors.map((a) => [a.id, a.count, a.added, a.removed]),
    [['v', 2, 1, 1]],
  )
  assert.deepEqual(
    stats.authors[0].weeks.map((w) => w.count),
    [1, 1, 0],
  )
  assert.equal(summarizeVersionHistory([c], c.id, period), undefined)
  assert.equal(summarizeVersionHistory([...commits, c], c.id, period), undefined)
  assert.deepEqual(versionWindow(4, Date.UTC(2026, 11, 13, 12)), {
    from: Date.UTC(2026, 10, 22),
    until: Date.UTC(2026, 11, 13, 12) + 1,
  })
  const input = {
    repositoryId: root,
    rootRepositoryId: root,
    createdBy: 'u',
    createdAt: initial.committedAt,
  }
  const main = createBranch({ ...input, name: 'main' }, c)!
  const draft = createBranch({ ...input, name: 'draft' }, other)!
  const mergedCommit = createCommit(
    { ...initial, id: 'merge', committedAt: c.committedAt, snapshot: b.snapshot },
    other,
    b,
  )!
  const joined = summarizeVersionHistory([...commits, mergedCommit], mergedCommit.id, period, true)!
  assert.deepEqual(joined.entries.map((e) => e.commit.id).sort(), ['a', 'b', 'other'])
  assert.deepEqual(joined.lineTotals.get(initial.committedAt), { added: 1, removed: 0 })
  assert.deepEqual(joined.lines, { added: 1, removed: 0 })
  assert.equal(joined.authors[0].weeks[0].textAdded, 1)
  assert.equal(joined.weeks[0].contributions, 1)
  assert.equal(joined.authors.length, 1)
  const graph = versionGraph(commits, [draft, main], 'main')!
  assert.deepEqual(
    graph.nodes.map((n) => [n.commit.id, n.lane, n.branches]),
    [
      ['a', 0, []],
      ['b', 0, []],
      ['c', 0, ['main']],
      ['other', 1, ['draft']],
    ],
  )
  assert.deepEqual(graph.edges, [
    { from: 'b', to: 'a' },
    { from: 'c', to: 'b' },
    { from: 'other', to: 'a' },
  ])
  assert.equal(
    versionGraph([initial, b, c, { ...other, parentId: 'other' }], [main, draft], 'main'),
    undefined,
  )
  assert.equal(
    versionGraph([initial, b, c, { ...other, parentId: 'missing' }], [main, draft], 'main'),
    undefined,
  )
  const base = createBranch({ ...input, name: 'main' }, initial)!
  const source = { ...main, name: 'source' }
  const pull = createPullRequest(
    { id: 'pr1', number: 1, title: 'Publish', authorId: 'v', createdAt: b.committedAt },
    base,
    source,
  )!
  const merged = mergePullRequest(
    pull,
    base,
    source,
    'u',
    c.committedAt,
    new Map(commits.map((commit) => [commit.id, commit])),
  )!.pullRequest
  const second = { ...pull, id: 'pr2', number: 2 }
  for (const ordering of [
    [pull, second],
    [second, pull],
  ])
    assert.deepEqual(
      summarizeVersionPulse([], ordering, root, {
        from: b.committedAt,
        until: period.until,
      }).activity.map((e) => e.pull.number),
      [2, 1],
    )
  const { activity, ...counts } = summarizeVersionPulse(
    [...commits, { ...c, id: 'copy', repositoryId: 'fork' }],
    [merged, { ...merged, repositoryId: 'fork' }],
    root,
    { from: b.committedAt, until: period.until },
  )
  assert.deepEqual(
    activity.map((event) => event.kind),
    ['merged', 'opened'],
  )
  assert.deepEqual(counts, { commits: 2, contributors: 1, opened: 1, merged: 1, closed: 0 })
})

void test('unborn main is a valid zero-node version graph, not missing history', () => {
  const state = initialVersionState('repo', 'owner', 1)!
  assert.deepEqual(versionGraph(state.commits, state.branches, state.defaultBranch), {
    nodes: [],
    lanes: 0,
    edges: [],
  })
})

void test('Data line changes preserve interior matches, normalize CRLF and report bounded work', () => {
  const data = (content: string) => ({
    kind: 'data' as const,
    content,
    resourceId: 'a',
    revisionId: 'r',
    sourceRepositoryId: 's',
  })
  const change = {
    kind: 'modified' as const,
    before: data('a\r\nb\r\nc\r\nd\n'),
    after: data('a\nx\nc\ny\nz'),
  }
  assert.deepEqual(countLineChanges([change], { remaining: 12 }), { added: 3, removed: 2 })
  assert.equal(countLineChanges([change], { remaining: 11 }), null)
  assert.deepEqual(countLineChanges([{ kind: 'removed', before: data('') }], { remaining: 0 }), {
    added: 0,
    removed: 0,
  })
})
