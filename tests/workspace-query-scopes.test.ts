import { refreshIssue } from '../src/app/features/repository/issue/refresh-issue.ts'
import {
  accountDirectoryScope,
  resourceListKey,
  searchScope,
} from '../src/app/features/account/query-keys.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { addressBatch } from '../src/app/features/account/address-links/batch.ts'
import { budgetQueryScope } from '../src/app/features/finance/query-keys.ts'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { projectKeys } from '../src/app/features/project/query-keys.ts'
import { browseScope, inboxKey, repositoryKeys } from '../src/app/features/repository/query-keys.ts'
import { updateAccountResourceQueries } from '../src/app/workflows/account-selection/update-account-resource-queries.ts'

void test('Dashboard 與未讀收件匣合併同一請求，撤權清除該身分的結果', async () => {
  const client = new QueryClient()
  const dashboard = inboxKey('member', { view: 'inbox', unread: true })
  const inbox = inboxKey('member', { view: 'inbox', unread: true, sort: 'newest' })
  const otherActor = inboxKey('other-member', { unread: true })
  let requests = 0
  const read = () => Promise.resolve(++requests)
  try {
    assert.deepEqual(
      await Promise.all([
        client.fetchQuery({ queryKey: dashboard, queryFn: read }),
        client.fetchQuery({ queryKey: inbox, queryFn: read }),
      ]),
      [1, 1],
    )
    assert.equal(requests, 1)
    assert.equal(client.getQueryData(otherActor), undefined)
    client.setQueryData(otherActor, 0)
    updateAccountResourceQueries(client, 'member', 'org-a', 'revoked')
    assert.equal(client.getQueryData(dashboard), undefined)
    assert.equal(client.getQueryData(inbox), undefined)
    assert.equal(client.getQueryData(otherActor), 0)
  } finally {
    client.clear()
  }
})

void test('存取訊號先於首次讀取完成時，目錄與資源只接受重讀結果', async () => {
  const client = new QueryClient()
  for (const queryKey of [
    [...accountDirectoryScope('member'), null],
    browseScope('member'),
    [...searchScope('member', null), 'query'],
    resourceListKey('member', { kind: 'project' }, undefined),
    repositoryKeys.list('member', 'org-a'),
  ]) {
    let finish!: (value: string) => void
    const first = new Promise<string>((resolve) => {
      finish = resolve
    })
    let reads = 0
    const observer = new QueryObserver(client, {
      queryKey,
      queryFn: () => (++reads === 1 ? first : 'fresh'),
    })
    const stop = observer.subscribe(() => {})
    try {
      updateAccountResourceQueries(client, 'member', 'org-a', 'changed')
      finish('stale')
      await observer.getCurrentQuery().promise
      assert.equal(observer.getCurrentResult().data, 'fresh')
      assert.equal(reads, 2)
    } finally {
      stop()
      client.clear()
    }
  }
})

void test('重設撤權的帳戶查詢，丟棄舊回應並保留其他帳戶與身分的快取', async () => {
  const client = new QueryClient()
  const issues = repositoryKeys.issues('member', 'org-a', 'repository')
  const project = projectKeys.list('member', 'org-a')
  const otherWorkspace = repositoryKeys.issues('member', 'org-b', 'org-a')
  const otherActor = projectKeys.list('other-member', 'org-a')
  try {
    client.setQueryData(issues, '舊 Issue')
    client.setQueryData(project, '舊 Project')
    client.setQueryData(otherWorkspace, '其他工作區的 Issue')
    client.setQueryData(otherActor, '其他身分的 Project')

    let resolveLate!: (data: string) => void
    const lateResponse = new Promise<string>((resolve) => {
      resolveLate = resolve
    })
    const fetching = client.fetchQuery({ queryKey: issues, queryFn: () => lateResponse })
    const cancelled = assert.rejects(fetching, { name: 'Error', message: 'CancelledError' })
    await client.resetQueries({ queryKey: repositoryKeys.issueScope('member', 'org-a') })
    await client.resetQueries({ queryKey: projectKeys.list('member', 'org-a') })
    resolveLate('撤權前發出的回應')
    await cancelled

    assert.equal(client.getQueryData(issues), undefined)
    assert.equal(client.getQueryData(project), undefined)
    assert.equal(client.getQueryData(otherWorkspace), '其他工作區的 Issue')
    assert.equal(client.getQueryData(otherActor), '其他身分的 Project')
  } finally {
    client.clear()
  }
})

void test('帳戶撤權清除跨帳戶投影，隔離其他操作者與其他帳戶的管理快取', () => {
  const client = new QueryClient()
  const projections = (subject: string) => [
    [...budgetQueryScope(subject), { organizationId: 'org-a' }],
    ['finance.expenseClaim.summary', { subject, repositoryId: 'repo' }, ['claim']],
    ['account.slug.resolve', subject, 'Team', 'org', 'team'],
    ['content.announcement.list', subject, { ownerId: 'org-a' }],
  ]
  const affected = projections('member')
  const retained = [...projections('other-member'), ['account.management', 'member', 'org-b']]
  try {
    for (const key of [...affected, ...retained]) client.setQueryData(key, 'cached')
    updateAccountResourceQueries(client, 'member', 'org-a', 'revoked')
    for (const key of affected)
      assert.equal(client.getQueryData(key), undefined, JSON.stringify(key))
    for (const key of retained)
      assert.equal(client.getQueryData(key), 'cached', JSON.stringify(key))
  } finally {
    client.clear()
  }
})

void test('撤權清除停用中但仍有訂閱者的資料，晚到的回應不能恢復舊資料', async () => {
  const client = new QueryClient()
  const queryKey = repositoryKeys.list('member', 'org-a')
  client.setQueryData(queryKey, 'old')
  const observer = new QueryObserver(client, { queryKey, enabled: false })
  const unsubscribe = observer.subscribe(() => {})
  try {
    let finish!: (value: string) => void
    const pending = new Promise<string>((resolve) => {
      finish = resolve
    })
    const cancelled = assert.rejects(client.fetchQuery({ queryKey, queryFn: () => pending }), {
      message: 'CancelledError',
    })
    updateAccountResourceQueries(client, 'member', 'org-a', 'revoked')
    finish('late')
    await cancelled
    assert.equal(observer.getCurrentResult().data, undefined)
    assert.equal(client.getQueryData(queryKey), undefined)
  } finally {
    unsubscribe()
    client.clear()
  }
})

void test('公開網址依身分每百筆分批，取消不影響相鄰項，失敗或缺項整批回退', async () => {
  const calls: Array<[string, number]> = []
  const load = addressBatch((actor, rows) =>
    Promise.try(() => {
      calls.push([actor, rows.length])
      if (actor === 'error') throw new Error('offline')
      if (actor === 'partial') return [{ username: 'wrong', slug: null }]
      return rows.map(({ id }) => ({ username: actor + id, slug: null }))
    }),
  )
  const cancelled = new AbortController()
  const late = new AbortController()
  const read = (actor: string, id: string, signal = new AbortController().signal) =>
    load(actor, { kind: 'User', id }, signal)
  const results = Promise.all([
    read('alice', 'first', cancelled.signal),
    read('bob', 'b'),
    read('alice', 'second', late.signal),
    ...Array.from({ length: 100 }, (_, i) => read('alice', String(i))),
    read('error', 'a'),
    read('partial', 'a'),
    read('partial', 'b'),
  ])
  cancelled.abort()
  queueMicrotask(() => late.abort())
  assert.deepEqual(await results, [
    null,
    { username: 'bobb', slug: null },
    null,
    ...Array.from({ length: 100 }, (_, i) => ({ username: 'alice' + i, slug: null })),
    null,
    null,
    null,
  ])
  assert.deepEqual(calls, [
    ['alice', 100],
    ['alice', 1],
    ['bob', 1],
    ['error', 1],
    ['partial', 2],
  ])
})

void test('撤權同時清除瀏覽、搜尋與跨 Owner 清單，其他身分不受影響', () => {
  const client = new QueryClient()
  const keys = (subject: string) => [
    browseScope(subject),
    [...searchScope(subject, null), 'query'],
    resourceListKey(subject, { kind: 'repository' }, 'cursor'),
  ]
  try {
    for (const key of [...keys('member'), ...keys('other')]) client.setQueryData(key, 'cached')
    updateAccountResourceQueries(client, 'member', 'org-a', 'revoked')
    for (const key of keys('member')) assert.equal(client.getQueryData(key), undefined)
    for (const key of keys('other')) assert.equal(client.getQueryData(key), 'cached')
  } finally {
    client.clear()
  }
})

void test('issue creation refreshes both Pulse periods and author projections only in the current scope', async () => {
  const client = new QueryClient()
  const scope = ['viewer', 'org', 'repo'] as const
  const affected = [
    [...repositoryKeys.issues(...scope), null],
    ...[7, 30].map((days) => [...repositoryKeys.pulse(...scope), days]),
    repositoryKeys.insight(...scope, 'community'),
    repositoryKeys.contributors(...scope),
    [
      ...repositoryKeys.contributions({ subject: 'viewer', profileId: 'viewer', year: 2026 }),
      'summary',
    ],
  ]
  const unchanged = [
    repositoryKeys.insight(...scope, 'traffic'),
    repositoryKeys.insight('other', 'org', 'repo', 'community'),
    repositoryKeys.insight('viewer', 'other', 'repo', 'community'),
    repositoryKeys.insight('viewer', 'org', 'other', 'community'),
    repositoryKeys.contributions({ subject: 'viewer', profileId: 'other' }),
  ]
  try {
    for (const key of [...affected, ...unchanged]) client.setQueryData(key, 0)
    await refreshIssue(client, ...scope, 'create')
    for (const key of affected) assert.equal(client.getQueryState(key)?.isInvalidated, true)
    for (const key of unchanged) assert.equal(client.getQueryState(key)?.isInvalidated, false)
  } finally {
    client.clear()
  }
})

void test('closing an issue supersedes a pending initial community read without changing creation counts', async () => {
  const client = new QueryClient()
  const scope = ['viewer', 'org', 'repo'] as const
  const queryKey = repositoryKeys.insight(...scope, 'community')
  let finish!: (value: number) => void
  const first = new Promise<number>((resolve) => {
    finish = resolve
  })
  let reads = 0
  const observer = new QueryObserver(client, {
    queryKey,
    queryFn: () => (++reads === 1 ? first : Promise.resolve(1)),
  })
  const unsubscribe = observer.subscribe(() => {})
  try {
    client.setQueryData(repositoryKeys.contributors(...scope), 5)
    await refreshIssue(client, ...scope, 'close')
    finish(0)
    await first
    assert.equal(reads, 2)
    assert.equal(client.getQueryData(queryKey), 1)
    assert.equal(client.getQueryState(repositoryKeys.contributors(...scope))?.isInvalidated, false)
  } finally {
    finish(0)
    unsubscribe()
    client.clear()
  }
})

void test('one batch of duplicate Issue settlements reads each active source once', async () => {
  const client = new QueryClient()
  const scope = ['viewer', 'org', 'repo'] as const
  let calls = 0
  const observer = new QueryObserver(client, {
    queryKey: [...repositoryKeys.issues(...scope), null],
    initialData: 0,
    staleTime: Infinity,
    queryFn: () => ++calls,
  })
  const stop = observer.subscribe(() => {})
  try {
    await Promise.all([
      refreshIssue(client, ...scope, 'close'),
      refreshIssue(client, ...scope, 'close'),
    ])
    assert.equal(calls, 1)
  } finally {
    stop()
    client.clear()
  }
})

void test('a comment impacts the list and one timeline, preserving unrelated issue and insight reads', async () => {
  const client = new QueryClient()
  const scope = ['member', 'org', 'repo'] as const
  const issues = repositoryKeys.issues(...scope)
  const keys = [
    [...issues, null],
    [...issues, 1],
    [...issues, 2],
    repositoryKeys.insight(...scope, 'traffic'),
  ]
  try {
    for (const key of keys) client.setQueryData(key, 0)
    await refreshIssue(client, ...scope, 'comment', 1)
    assert.deepEqual(
      keys.map((queryKey) => client.getQueryState(queryKey)?.isInvalidated),
      [true, true, false, false],
    )
  } finally {
    client.clear()
  }
})
