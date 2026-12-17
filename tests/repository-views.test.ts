import { repositoryKeys } from '../src/app/features/repository/query-keys.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { demandPolicy, visibleResult } from '../src/app/query/policy.ts'
import { refreshSources } from '../src/app/query/refresh.ts'
import { timelineRows } from '../src/app/features/repository/views/timeline.ts'

void test('demand follows observers and invalidations never reach a replacement cache entry', async () => {
  const client = new QueryClient()
  const key = ['repository.versions', 'A', 'owner', 'r']
  const other = ['repository.versions', 'B', 'owner', 'r']
  let calls = 0
  const options = { queryKey: key, initialData: 0, staleTime: Infinity, queryFn: () => ++calls }
  const one = new QueryObserver(client, options).subscribe(() => {})
  const two = new QueryObserver(client, options).subscribe(() => {})
  client.setQueryData(other, 42)
  client.setQueryData([...key, 'detail'], 9)
  try {
    await refreshSources(client, [key, key.slice(0, 2), key])
    assert.equal(calls, 1)
    one()
    await refreshSources(client, [key])
    assert.equal(calls, 2)
    two()
    await refreshSources(client, [key])
    assert.equal(calls, 2)
    assert.equal(client.getQueryState(key)?.isInvalidated, true)
    assert.equal(client.getQueryState(other)?.isInvalidated, false)
    assert.equal(client.getQueryState([...key, 'detail'])?.isInvalidated, false)
    const pending = refreshSources(client, [key])
    client.removeQueries({ queryKey: key })
    client.setQueryData(key, 7)
    await pending
    assert.equal(client.getQueryState(key)?.isInvalidated, false)
    assert.equal(client.getQueryData(key), 7)
  } finally {
    one()
    two()
    client.clear()
  }
})

void test('a later batch supersedes an unfinished read even when transport ignores abort', async () => {
  const client = new QueryClient()
  const key = ['repository.pulse', 'me', 'org', 'r', 7]
  let finish!: (n: number) => void
  const delayed = new Promise<number>((resolve) => {
    finish = resolve
  })
  let calls = 0
  const stop = new QueryObserver(client, {
    queryKey: key,
    initialData: 0,
    staleTime: Infinity,
    queryFn: () => (++calls === 1 ? delayed : Promise.resolve(2)),
  }).subscribe(() => {})
  try {
    const first = refreshSources(client, [key])
    await Promise.resolve()
    assert.equal(calls, 1)
    await refreshSources(client, [key])
    finish(1)
    await first
    assert.equal(client.getQueryData(key), 2)
    assert.equal(calls, 2)
  } finally {
    stop()
    client.clear()
  }
})
void test('timeline ties have stable identities, replays collapse and missing times remain unknown', () => {
  const a = { id: 'a', type: 'issue.reopened' as const, occurredAt: 10, actorId: 'u' }
  const b = { ...a, id: 'b' }
  const timelineEvents = [
    b,
    a,
    { actorId: 'u', occurredAt: 10, type: 'issue.reopened' as const, id: 'a' },
  ]
  const comments = [
    { id: 'a', body: 'ok', authorId: 'u', createdAt: 10, version: 1 },
    { id: 'x', body: 'old', authorId: 'u', version: 1 },
  ]
  const rows = timelineRows({ comments, timelineEvents })
  assert.deepEqual(
    rows.map((r) => [r.kind, r.id]),
    [
      ['comment', 'a'],
      ['event', 'a'],
      ['event', 'b'],
      ['comment', 'x'],
    ],
  )
  assert.deepEqual(
    rows,
    timelineRows({ comments: [...comments].reverse(), timelineEvents: [a, b] }),
  )
  assert.equal(rows.at(-1)?.at, undefined)
  assert.throws(
    () => timelineRows({ timelineEvents: [a, { ...a, actorId: 'other' }] }),
    /Conflicting/,
  )
})

void test('a second observer reuses a completed result until demand restarts', async () => {
  const client = new QueryClient()
  let calls = 0
  const options = {
    ...demandPolicy,
    queryKey: ['repository.activity', 'u', 'o', 'r'],
    queryFn: () => ++calls,
  }
  const first = new QueryObserver(client, options)
  const stop = first.subscribe(() => {})
  try {
    await client.query(options)
    const second = new QueryObserver(client, options)
    const release = second.subscribe(() => {})
    assert.equal(calls, 1)
    assert.equal(second.getCurrentResult().data, 1)
    release()
    stop()
    const again = new QueryObserver(client, options)
    const close = again.subscribe(() => {})
    assert.equal(calls, 2)
    close()
  } finally {
    stop()
    client.clear()
  }
})

void test('disabled readers and an old eligibility generation cannot fetch the current view', async () => {
  const client = new QueryClient()
  const base = ['repository.issues', 'member', 'org', 'r', 1]
  const old = [...base, { repositoryScope: { generation: 1 } }]
  const current = [...base, { repositoryScope: { generation: 2 } }]
  let reads = 0
  client.setQueryData(old, 'old')
  const observer = new QueryObserver(client, {
    ...demandPolicy,
    queryKey: current,
    enabled: false,
    queryFn: () => ++reads,
  })
  const stop = observer.subscribe(() => {})
  try {
    await refreshSources(client, [old, current])
    assert.equal(reads, 0)
    assert.equal(observer.getCurrentResult().data, undefined)
  } finally {
    stop()
    client.clear()
  }
})

void test('a disabled observer cannot suppress re-entry, failed revalidation hides retained data', async () => {
  const client = new QueryClient()
  let reads = 0
  let rejected = false
  const options = {
    ...demandPolicy,
    queryKey: ['repository.versions', 'a', 'o', 'r'],
    queryFn: () => {
      reads++
      if (rejected) throw new Error('denied')
      return { canManage: true, rows: [reads] }
    },
  }
  const passive = new QueryObserver(client, { ...options, enabled: false }).subscribe(() => {})
  const first = new QueryObserver(client, options)
  const stop = first.subscribe(() => {})
  try {
    await client.query(options)
    stop()
    const second = new QueryObserver(client, options)
    const release = second.subscribe(() => {})
    try {
      assert.equal(reads, 2)
      await client.query(options)
      assert.deepEqual(visibleResult(second.getCurrentResult()).data?.rows, [2])
      rejected = true
      const denied = visibleResult(await second.refetch())
      assert.equal(denied.isError, true)
      assert.equal(denied.data, undefined)
      rejected = false
      assert.deepEqual(visibleResult(await second.refetch()).data?.rows, [4])
    } finally {
      release()
    }
  } finally {
    passive()
    stop()
    client.clear()
  }
})

void test('star summaries cannot alias directory results when IDs equal view names', () => {
  const client = new QueryClient()
  try {
    for (const viewer of ['owner', 'visitor']) {
      for (const kind of ['popular', 'rows'] as const) {
        const directory = repositoryKeys.starResult(viewer, kind, viewer)
        const summary = repositoryKeys.starResult(viewer, 'summary', kind)
        client.setQueryData(directory, [viewer])
        client.setQueryData(summary, { count: 1 })
        assert.deepEqual(client.getQueryData(directory), [viewer])
        assert.deepEqual(client.getQueryData(summary), { count: 1 })
      }
      client.setQueryData(repositoryKeys.starResult(viewer, 'profile', 'lists'), [])
      client.setQueryData(repositoryKeys.starLists(viewer), [])
      assert.equal(client.getQueriesData({ queryKey: repositoryKeys.stars(viewer) }).length, 6)
    }
    assert.equal(client.getQueryCache().getAll().length, 12)
  } finally {
    client.clear()
  }
})
