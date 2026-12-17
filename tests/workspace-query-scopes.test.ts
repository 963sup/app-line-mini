import { inboxKey } from '../src/app/features/repository/inbox/inbox-query-key.ts'
import { viewerQueries } from '../src/app/query/policy.ts'
import { announcementInboxKey } from '../src/app/features/content/query-keys.ts'
import { refreshAfterRepositoryTransfer } from '../src/app/workflows/repository-changes/use-repository-change-refresh.ts'
import { contract as human } from '../src/contexts/resource/contracts/operations/human/human.contract.ts'
import { pointsScope } from '../src/app/features/points/query-keys.ts'
import { refreshDiscussion } from '../src/app/features/repository/discussion/refresh-discussion.ts'
import {
  refreshIssue,
  refreshIssueRelations,
  refreshIssueViews,
} from '../src/app/features/repository/issue/refresh-issue.ts'
import {
  accountDirectoryScope,
  resourceListKey,
  searchScope,
} from '../src/app/features/account/query-keys.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { addressBatch } from '../src/app/features/account/address-links/batch.ts'
import { refreshFamilies, refreshMatching, refreshSources } from '../src/app/query/refresh.ts'
import {
  budgetQueryScope,
  disbursementQueryScope,
  expenseClaimListKey,
  expenseClaimViews,
  expenseSummaryKey,
  repositoryExpenseClaimsKey,
  userExpenseClaimsKey,
} from '../src/app/features/finance/query-keys.ts'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { projectKeys } from '../src/app/features/project/query-keys.ts'
import {
  browseScope,
  noticeViews,
  repositoryKeys,
  repositoryWatchKey,
  watchViews,
} from '../src/app/features/repository/query-keys.ts'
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
        client.query({ queryKey: dashboard, queryFn: read }),
        client.query({ queryKey: inbox, queryFn: read }),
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

void test('通知查詢等價篩選合併一次請求，保留不同觀看者、游標及總覽種類', async () => {
  const client = new QueryClient()
  const cursor = { seconds: 1, nanos: 0, occurredAt: 2, id: 'a'.repeat(64), scope: 'b'.repeat(64) }
  const groups = [
    [
      inboxKey('u', { term: 'Issue' }),
      inboxKey('u', { term: ' issue ', sort: 'newest', unread: false }),
    ],
    [inboxKey('u', { term: '' }), inboxKey('u', { term: '   ' }), inboxKey('u', {})],
    [
      inboxKey('u', { view: 'subscriptions', unread: true }),
      inboxKey('u', { view: 'subscriptions' }),
    ],
    [
      inboxKey('u', { overview: 'repositories' }),
      inboxKey('u', {
        overview: 'repositories',
        term: 'other',
        view: 'done',
        unread: true,
        repositoryId: 'r',
        sort: 'oldest',
      }),
    ],
    [
      inboxKey('u', { term: 'Issue', cursor }),
      inboxKey('u', { term: 'issue', cursor: { ...cursor } }),
    ],
  ]
  let calls = 0
  try {
    for (const keys of groups) {
      const before = calls
      await Promise.all(
        keys.map((queryKey) => client.query({ queryKey, queryFn: () => Promise.resolve(++calls) })),
      )
      assert.equal(calls - before, 1, JSON.stringify(keys))
    }
    const different = [
      inboxKey('v', { term: 'issue' }),
      inboxKey('u', { term: 'issue', sort: 'oldest' }),
      inboxKey('u', { term: 'issue', repositoryId: 'r' }),
      inboxKey('u', { term: 'issue', cursor: { ...cursor, nanos: 1 } }),
      inboxKey('u', { term: 'issue', cursor: { ...cursor, scope: 'c'.repeat(64) } }),
      inboxKey('u', { overview: 'subscriptions' }),
      inboxKey('u', { overview: 'repositories', cursor }),
    ]
    for (const key of different) assert.equal(client.getQueryData(key), undefined)
    // Valid search text can expand beyond the wire limit after case folding.
    // Its invalid, already-expanded spelling must not hit the valid cache.
    const unicode = 'İ'.repeat(128)
    const valid = inboxKey('u', { term: unicode })
    const invalid = inboxKey('u', { term: unicode.toLowerCase() })
    assert.notDeepEqual(valid, invalid)
    assert.deepEqual(
      inboxKey('u', { term: 'İ'.repeat(127) + 'A' }),
      inboxKey('u', { term: 'İ'.repeat(127) + 'a' }),
    )

    assert.notDeepEqual(inboxKey('u', { repositoryId: '' }), inboxKey('u', {}))
    assert.notDeepEqual(
      inboxKey('u', { overview: 'watching', term: 'x'.repeat(129) }),
      inboxKey('u', { overview: 'watching' }),
    )
    const decoratedCursor = { ...cursor, debug: 'ignored' }
    assert.deepEqual(inboxKey('u', { cursor: decoratedCursor }), inboxKey('u', { cursor }))

    assert.equal(client.getQueryCache().getAll().length, groups.length)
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
    [human.actions.list.operationId, 'member', 'org-a', 'repo', 1],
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
    const fetching = client.query({ queryKey: issues, queryFn: () => lateResponse })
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
    [human.actions.list.operationId, subject, 'org-a', 'repo', 1],
    [...budgetQueryScope(subject), { organizationId: 'org-a' }],
    expenseSummaryKey({ subject, ownerId: 'org-a', repositoryId: 'repo' }, ['claim']),
    ['account.slug.resolve', subject, 'Team', 'org', 'team'],
    ['account.username.resolve', subject, 'name'],
    ['account.public-profile', subject, 'profile', null],
    ['repository-summary-invitation', subject, 'token'],
    userExpenseClaimsKey(subject),
    announcementInboxKey(subject),
    ['content.announcement.list', subject, { ownerId: 'org-a' }],
  ]
  const affected = projections('member')
  const retained = [
    ...projections('other-member'),
    ['account.management', 'member', 'org-b'],
    ['iam.members', 'member', 'org-b', null],
    ['content', 'unrelated', 'member'],
    ['finance', 'unrelated', 'member'],
  ]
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
    const cancelled = assert.rejects(client.query({ queryKey, queryFn: () => pending }), {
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

void test('從討論建立 Issue 也重讀作者貢獻，且不影響同名的其他擁有者或無關詳情', async () => {
  const client = new QueryClient()
  const scope = { subject: 'member', ownerId: 'team', repositoryId: 'repo' }
  const owner = ['member', 'team', 'repo'] as const
  const changed = [
    [...repositoryKeys.issues(...owner), null, { repositoryScope: scope }],
    [...repositoryKeys.pulse(...owner), 'month'],
    repositoryKeys.insight(...owner, 'community'),
    repositoryKeys.contributors(...owner),
    repositoryKeys.contributions({ subject: 'member', profileId: 'member', year: 2026 }),
  ]
  const unrelated = [
    [...repositoryKeys.issues(...owner), 8],
    repositoryKeys.insight('member', 'former', 'repo', 'community'),
    repositoryKeys.contributions({ subject: 'other', profileId: 'member' }),
    repositoryKeys.contributions({ subject: 'member', profileId: 'other' }),
  ]
  try {
    for (const key of [...changed, ...unrelated]) client.setQueryData(key, 'before')
    await refreshDiscussion(client, scope, 7, 'create-issue')
    for (const key of changed)
      assert.equal(client.getQueryState(key)?.isInvalidated, true, JSON.stringify(key))
    for (const key of unrelated)
      assert.equal(client.getQueryState(key)?.isInvalidated, false, JSON.stringify(key))
  } finally {
    client.clear()
  }
})

void test('已核准費用依不重複的申請集合合併，申請順序不改變快取身分', () => {
  const scope = { subject: 'u', ownerId: 'o', repositoryId: 'r' }
  const ids = ['z', 'a', 'z']
  assert.deepEqual(expenseSummaryKey(scope, ids), expenseSummaryKey(scope, ['a', 'z']))
  assert.deepEqual(ids, ['z', 'a', 'z'])
  assert.notDeepEqual(expenseSummaryKey(scope, ids), expenseSummaryKey(scope, ['a']))
})

void test('審核費用後重驗清單、核准總額與個人紀錄，保留其他資源與身分', async () => {
  const client = new QueryClient()
  const scope = { subject: 'u', ownerId: 'o', repositoryId: 'r' }
  const other = { ...scope, repositoryId: 'other' }
  const list = repositoryExpenseClaimsKey('u')
  const changed = [
    [...list, scope],
    expenseSummaryKey(scope, ['1']),
    expenseSummaryKey(scope, ['2', '1']),
    userExpenseClaimsKey('u'),
  ]
  const kept = [
    [...list, other],
    expenseSummaryKey(other, ['1']),
    expenseSummaryKey({ ...scope, subject: 'v' }, ['1']),
    userExpenseClaimsKey('v'),
  ]
  try {
    for (const key of [...changed, ...kept]) client.setQueryData(key, 1)
    await refreshFamilies(client, expenseClaimViews(scope))
    for (const key of changed)
      assert.equal(client.getQueryState(key)?.isInvalidated, true, JSON.stringify(key))
    for (const key of kept)
      assert.equal(client.getQueryState(key)?.isInvalidated, false, JSON.stringify(key))
  } finally {
    client.clear()
  }
})

void test('專案寫入後捨棄初讀的舊回應，合併重疊範圍，下一批仍可再次重讀', async () => {
  const client = new QueryClient()
  const scope = projectKeys.list('viewer', 'team')
  const key = projectKeys.list('viewer', 'team', { projectNumber: 2 })
  const other = projectKeys.list('viewer', 'other')
  let finish!: (value: string) => void
  const initial = new Promise<string>((resolve) => {
    finish = resolve
  })
  let reads = 0
  const observer = new QueryObserver(client, {
    queryKey: key,
    queryFn: () => (++reads === 1 ? initial : Promise.resolve('after-' + reads)),
  })
  const stop = observer.subscribe(() => {})
  try {
    client.setQueryData(other, 'keep')
    await refreshSources(client, [scope])
    assert.equal(reads, 1)
    const update = refreshFamilies(client, [scope, key])
    finish('before')
    await update
    assert.equal(client.getQueryData(key), 'after-2')
    await refreshFamilies(client, [scope])
    assert.equal(client.getQueryData(key), 'after-3')
    assert.equal(client.getQueryState(other)?.isInvalidated, false)
  } finally {
    stop()
    client.clear()
  }
})

void test('Issue 關係僅重讀同一操作者的兩端，略過僅有 Owner 的前綴', async () => {
  const client = new QueryClient()
  const left = repositoryKeys.issueView('u', 'a', 'left', 2)
  const right = repositoryKeys.issueView('u', 'b', 'right')
  const other = repositoryKeys.issueView('v', 'a', 'left')
  const prefix = repositoryKeys.issueScope('u', 'a')
  try {
    for (const key of [left, right, other, prefix]) client.setQueryData(key, 1)
    await refreshIssueViews(client, 'u', ['left', 'right', 'undefined'])
    assert.equal(client.getQueryState(left)?.isInvalidated, true)
    assert.equal(client.getQueryState(right)?.isInvalidated, true)
    assert.equal(client.getQueryState(other)?.isInvalidated, false)
    assert.equal(client.getQueryState(prefix)?.isInvalidated, false)
  } finally {
    client.clear()
  }
})

void test('跨庫 blocks 關係變更須刷新兩端依賴洞察，不觸及無關庫及觀看者', async () => {
  const client = new QueryClient()
  const keys = [
    repositoryKeys.issueView('u', 'a', 'left', 2),
    repositoryKeys.issueView('u', 'b', 'right'),
    [
      ...repositoryKeys.insight('u', 'a', 'left', 'dependency'),
      { repositoryScope: { subject: 'u' } },
    ],
    repositoryKeys.insight('u', 'b', 'right', 'dependency'),
    repositoryKeys.insight('u', 'a', 'left', 'community'),
    repositoryKeys.insight('u', 'a', 'unrelated', 'dependency'),
    repositoryKeys.insight('v', 'a', 'left', 'dependency'),
    repositoryKeys.issueView('v', 'a', 'left'),
    repositoryKeys.issueView('u', 'c', 'parent', 3),
    repositoryKeys.insight('u', 'c', 'parent', 'dependency'),
  ]
  const calls = keys.map(() => 0)
  const stops = keys.map((queryKey, index) =>
    new QueryObserver(client, {
      queryKey,
      initialData: 0,
      staleTime: Infinity,
      queryFn: () => ++calls[index],
    }).subscribe(() => {}),
  )
  try {
    await Promise.all([
      refreshIssueRelations(client, 'u', ['left', 'right', 'left'], 'blocks'),
      refreshIssueRelations(client, 'u', ['right', 'left'], 'blocks'),
    ])
    console.log('relation refresh', calls)
    assert.deepEqual(calls, [1, 1, 1, 1, 0, 0, 0, 0, 0, 0])
    calls.fill(0)
    await refreshIssueRelations(client, 'u', ['left', 'right', 'parent'], 'sub-issue')
    assert.deepEqual(calls, [1, 1, 0, 0, 0, 0, 0, 0, 1, 0])
    calls.fill(0)
    await refreshIssueViews(client, 'u', ['left', 'right'])
    assert.deepEqual(calls, [1, 1, 0, 0, 0, 0, 0, 0, 0, 0])
  } finally {
    stops.forEach((stop) => stop())
    client.clear()
  }
})

void test('關注與取消關注共用訂閱和通知範圍，保留其他庫及身分', async () => {
  const client = new QueryClient()
  const scope = { subject: 'u', repositoryId: 'r' }
  const inbox = inboxKey('u', { overview: 'watching' })
  const watch = [...repositoryWatchKey(scope), { repositoryScope: scope }]
  const other = repositoryWatchKey({ ...scope, repositoryId: 'other' })
  const otherViewer = inboxKey('v', { overview: 'watching' })
  try {
    for (const key of [inbox, watch, other, otherViewer]) client.setQueryData(key, 1)
    await refreshFamilies(client, watchViews(scope))
    assert.equal(client.getQueryState(inbox)?.isInvalidated, true)
    assert.equal(client.getQueryState(watch)?.isInvalidated, true)
    assert.equal(client.getQueryState(other)?.isInvalidated, false)
    assert.equal(client.getQueryState(otherViewer)?.isInvalidated, false)
  } finally {
    client.clear()
  }
})

void test('Watch 變更只重讀本人追蹤總覽與目標庫設定，不重讀通知串及精確計數', async () => {
  const client = new QueryClient()
  const scope = { subject: 'u', repositoryId: 'r' }
  const keys = [
    [...inboxKey('u', { overview: 'watching' }), { repositoryScope: scope }],
    [...repositoryWatchKey(scope), { repositoryScope: scope }],
    inboxKey('u', {}),
    inboxKey('u', { unread: true }),
    inboxKey('u', { overview: 'repositories' }),
    inboxKey('u', { overview: 'subscriptions' }),
    repositoryWatchKey({ ...scope, repositoryId: 'other' }),
    inboxKey('v', { overview: 'watching' }),
  ]
  const reads = keys.map(() => 0)
  const stops = keys.map((queryKey, index) =>
    new QueryObserver(client, {
      queryKey,
      initialData: 0,
      staleTime: Infinity,
      queryFn: () => ++reads[index],
    }).subscribe(() => {}),
  )
  try {
    await refreshFamilies(client, watchViews(scope))
    console.log('watch refresh source calls', reads)
    assert.deepEqual(reads, [1, 1, 0, 0, 0, 0, 0, 0])
    // An uncertain settlement must still recheck the broader notification scope.
    await refreshFamilies(client, watchViews(scope, true))
    assert.deepEqual(reads, [2, 2, 1, 1, 1, 1, 0, 0])
  } finally {
    stops.forEach((stop) => stop())
    client.clear()
  }
})

void test('Thread 旗標只重讀相依的明細及計數；不確定結果仍完整重驗', async () => {
  const client = new QueryClient()
  const keys = [
    inboxKey('u', {}),
    inboxKey('u', { unread: true }),
    inboxKey('u', { view: 'saved' }),
    inboxKey('u', { view: 'done' }),
    inboxKey('u', { view: 'subscriptions' }),
    [...inboxKey('u', { overview: 'repositories' }), { repositoryScope: { subject: 'u' } }],
    inboxKey('u', { overview: 'subscriptions' }),
    inboxKey('u', { overview: 'watching' }),
    inboxKey('v', {}),
    repositoryWatchKey({ subject: 'u', repositoryId: 'r' }),
  ]
  const reads = keys.map(() => 0)
  const stops = keys.map((queryKey, index) =>
    new QueryObserver(client, {
      queryKey,
      initialData: 0,
      staleTime: Infinity,
      queryFn: () => ++reads[index],
    }).subscribe(() => {}),
  )
  try {
    for (const [field, expected] of [
      ['read', [1, 1, 1, 1, 1, 0, 0, 0, 0, 0]],
      ['saved', [1, 1, 1, 1, 1, 0, 0, 0, 0, 0]],
      ['done', [1, 1, 1, 1, 1, 1, 0, 0, 0, 0]],
      ['subscribed', [1, 1, 1, 1, 1, 0, 1, 0, 0, 0]],
      [undefined, [1, 1, 1, 1, 1, 1, 1, 1, 0, 0]],
    ] as const) {
      reads.fill(0)
      await refreshMatching(client, noticeViews('u', field))
      assert.deepEqual(reads, expected, field)
    }
  } finally {
    stops.forEach((stop) => stop())
    client.clear()
  }
})

void test('專案清單的摘要、明細與關係圖各自快取，依身分與所有者一起失效', async () => {
  const client = new QueryClient()
  const scope = projectKeys.list('viewer', 'org')
  const detail = { projectNumber: 1 }
  const keys = [
    scope,
    projectKeys.list('viewer', 'org', { summaryOnly: true }),
    projectKeys.list('viewer', 'org', detail),
    projectKeys.list('viewer', 'org', { projectNumber: 1, graph: true }),
    projectKeys.list('viewer', 'org', { projectNumber: 2, graph: true }),
  ]
  const other = projectKeys.list('other', 'org', { projectNumber: 1, graph: true })
  try {
    keys.forEach((key, index) => client.setQueryData(key, index))
    detail.projectNumber = 2
    client.setQueryData(other, 'keep')
    assert.deepEqual(projectKeys.list('viewer', 'org', {}), scope)
    assert.deepEqual(keys[2], [...scope, { projectNumber: 1 }])
    assert.deepEqual(
      keys.map((key) => client.getQueryData(key)),
      [0, 1, 2, 3, 4],
    )
    await client.invalidateQueries({ queryKey: scope })
    assert.ok(keys.every((key) => client.getQueryState(key)?.isInvalidated))
    assert.equal(client.getQueryState(other)?.isInvalidated, false)
  } finally {
    client.clear()
  }
})

void test('庫目錄的團隊和單庫即使同名也分開，整批更新只影響該觀看者和所有者', async () => {
  const client = new QueryClient()
  const owner = repositoryKeys.list('viewer', 'org')
  const team = repositoryKeys.list('viewer', 'org', 'same')
  const detail = repositoryKeys.list('viewer', 'org', undefined, 'same')
  const member = repositoryKeys.list('viewer', 'org', 'same', 'same')
  const keys = [
    owner,
    team,
    detail,
    member,
    repositoryKeys.list('other', 'org', undefined, 'same'),
    repositoryKeys.list('viewer', 'elsewhere', undefined, 'same'),
  ]
  const invalidated = () => keys.map((key) => client.getQueryState(key)?.isInvalidated)
  try {
    keys.forEach((key, index) => client.setQueryData(key, index))
    assert.deepEqual(
      keys.map((key) => client.getQueryData(key)),
      [0, 1, 2, 3, 4, 5],
    )
    await refreshSources(client, [detail])
    assert.deepEqual(invalidated(), [false, false, true, false, false, false])
    await refreshFamilies(client, [owner])
    assert.deepEqual(invalidated(), [true, true, true, true, false, false])
  } finally {
    client.clear()
  }
})

void test('repository transfer rechecks Human, Financial and Points projections for the affected viewer', async () => {
  const client = new QueryClient()
  const projections = (subject: string) => {
    const scope = { subject, ownerId: 'org-a', repositoryId: 'repo' }
    return [
      [human.actions.list.operationId, subject, 'org-a', 'repo', 1],
      repositoryKeys.activity(subject, 'org-a'),
      [...budgetQueryScope(subject), scope],
      [...disbursementQueryScope(subject), scope],
      expenseClaimListKey(scope),
      expenseSummaryKey(scope, ['claim']),
      userExpenseClaimsKey(subject),
      [...pointsScope(subject), 'enterprise:a'],
      ['conversation.tools', subject, false],
      ['conversation.reviews', subject],
      ['conversation.digest', subject, 'group', 'group-id', 'repo'],
      ['interaction.line-group', subject, 'Repository', 'repo'],
    ]
  }
  const affected = projections('member')
  const unaffected = [
    ...projections('other'),
    ['resourceful.list', 'member'],
    ['finance', 'unrelated', 'member'],
  ]
  try {
    for (const key of [...affected, ...unaffected]) client.setQueryData(key, 'cached')
    await refreshAfterRepositoryTransfer(client, 'member')
    for (const key of affected)
      assert.equal(client.getQueryState(key)?.isInvalidated, true, JSON.stringify(key))
    for (const key of unaffected)
      assert.equal(client.getQueryState(key)?.isInvalidated, false, JSON.stringify(key))
  } finally {
    client.clear()
  }
})

void test('local query prefixes cannot override viewer identity', () => {
  const client = new QueryClient()
  const own = ['iam.members', 'member', 'org-a']
  const other = ['iam.members', 'other', 'org-a']
  const ownProjection = ['resource.human.list', { subject: 'member', ownerId: 'org-a' }]
  const foreignProjection = ['resource.human.list', { subject: 'other', ownerId: 'org-a' }]
  try {
    for (const key of [own, other, ownProjection, foreignProjection]) client.setQueryData(key, 1)
    const filters = viewerQueries('member', () => false, [own, other])
    assert.deepEqual(
      client
        .getQueryCache()
        .findAll(filters)
        .map(({ queryKey }) => queryKey),
      [own, ownProjection],
    )
  } finally {
    client.clear()
  }
})
