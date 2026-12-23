/*
# 儲存庫清單排序

## Purpose

在授權範圍內先排序再分頁。

```ts
orderedPulls(rows, { sort: 'updated', direction: 'desc' }, now) // → most recently updated first
orderedPulls(rows, { sort: 'long-running', direction: 'desc' }, now) // → only old open requests with recent activity
orderedForks(rows, 'stargazers') // → same ordering as watchers
communityPage(rows, publicNames, { per_page: 1 }) // → filters unavailable public names before pagination
```

## Scope

變更申請、衍生副本與已授權社群名單的公開排序。

## Laws

### REPO-ORDER-01

活動與留言數分開排序。長期申請限超過一個月且最近一個月仍有活動的開放申請。收藏別名順序一致。

### REPO-COMMUNITY-01

社群名單先排除無可見公開名稱的項目，再分頁。僅明確要求匿名貢獻時得保留筆數，且不得包含識別。

### REPO-FORK-PAGE-01

先依授權結果排序，排除缺少地址或名稱不符的分支儲存庫，才計算分頁。地址查詢失敗時不得傳回部分結果。

## Authority

[Pull requests](https://docs.github.com/en/rest/pulls/pulls) 與 [Forks](https://docs.github.com/en/rest/repos/forks)。

## Invariants

排序不改寫輸入。

## State Transitions

新留言改變熱門與活動順序。

## Edge Cases

月底、關閉與無活動的申請。

## Counterexamples

只依建立時間排序會漏掉最近更新的舊申請。

## Known Limitations

權限由來源交易驗證。

## Unresolved Design Decisions

以 UTC 曆月截斷月底。
*/
import { communityPage } from '../../../src/contexts/collaboration/domain/repository-public-page.policy.ts'
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as order from '../../../src/contexts/collaboration/domain/repository-version-control-order.policy.ts'
import { visibleForkPage } from '../../../src/contexts/collaboration/application/repository-read-fork-page.query.ts'

const id = 'REPO-ORDER-01'
const histories = [
  { sort: 'oldest', expected: [1, 3, 2] },
  { sort: 'newest', expected: [2, 3, 1] },
  { sort: 'missing', expected: ['Missing authorized fork popularity'] },
  { sort: 'tied', expected: [1, 2, 3] },
  { sort: 'default', expected: [1, 2, 3, 4] },
  { sort: 'boundary', expected: [2, 1] },
  { sort: 'no-comments', expected: [2, 1] },
  { sort: 'updated', expected: [2, 3, 1, 4] },
  { sort: 'popularity', expected: [1, 2, 3, 4] },
  { sort: 'long-running', expected: [2] },
  { sort: 'stargazers', expected: [2, 1, 3] },
  { sort: 'watchers', expected: [2, 1, 3] },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement: 'Order authorized rows using the requested fact.',
    authority: 'GitHub REST pulls and forks',
    limits: 'Pre-pagination order only.',
  },
  owns: [
    'src/contexts/collaboration/domain/repository-version-control-order.policy.ts#orderedPulls',
    'src/contexts/collaboration/domain/repository-version-control-order.policy.ts#orderedForks',
  ],
  histories,
  label: (h) => h.sort,
  model: (h) => h.expected,
  driver({ sort }, observe) {
    try {
      if (sort === 'boundary') {
        const now = Date.UTC(2026, 2, 31),
          cutoff = Date.UTC(2026, 1, 28)
        const rows = [
          [1, cutoff - 1, cutoff],
          [2, cutoff - 2, now],
          [3, cutoff, now],
          [4, cutoff - 1, now + 1],
        ].map(([number, createdAt, updatedAt]) => ({
          request: { number, createdAt, updatedAt, state: 'open' },
        }))
        observe(
          'order',
          order.orderedPulls(rows, { sort: 'long-running' }, now).map((x) => x.request.number),
        )
        return
      }
      if (sort === 'no-comments') {
        const rows = [
          { request: { number: 2, createdAt: 1, state: 'open' } },
          { request: { number: 1, createdAt: 2, state: 'open', comments: [{}] } },
        ]
        observe(
          'order',
          order.orderedPulls(rows, { sort: 'popularity' }, 0).map((x) => x.request.number),
        )
        return
      }
      if (['stargazers', 'watchers', 'oldest', 'newest', 'missing', 'tied'].includes(sort)) {
        observe(
          'order',
          order
            .orderedForks(
              [
                { repositoryId: '1', createdAt: 1, stars: sort === 'missing' ? undefined : 0 },
                { repositoryId: '2', createdAt: 3, stars: sort === 'tied' ? 0 : 4 },
                { repositoryId: '3', createdAt: 2, stars: 0 },
              ].reverse(),
              sort === 'tied' || sort === 'missing' ? 'watchers' : sort,
            )
            .map((x) => Number(x.repositoryId)),
        )
        return
      }
      const rows = [
        [1, 27, 27, 4],
        [2, 26, 58, 3],
        [3, 25, 55, 2],
        [4, 24, 26, 1],
      ].map(([number, start, end, n]) => ({
        request: {
          number,
          state: number === 3 ? 'closed' : 'open',
          createdAt: Date.UTC(2026, 1, start),
          updatedAt: Date.UTC(2026, 1, end),
          comments: Array.from({ length: n }, () => ({})),
        },
      }))
      observe(
        'order',
        order
          .orderedPulls(
            rows,
            sort === 'default' ? {} : { sort, direction: 'desc' },
            Date.UTC(2026, 2, 31),
          )
          .map((x) => x.request.number),
      )
    } catch (error) {
      observe('order', [error instanceof Error ? error.message : 'unknown'])
    }
  },
  check: (_, trace, expected) =>
    differs('order', id, trace, [{ checkpoint: 'order', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'uses creation only',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'order', value: [1, 2, 3, 4] }],
    },
  ],
})

const community = 'REPO-COMMUNITY-01'
const examples = [
  { page: 1, anon: false, expected: [{ id: 'b', login: 'bob', count: 2 }] },
  { page: 2, anon: false, expected: [] },
  { page: 1, anon: true, expected: [{ count: 4 }] },
  { page: 2, anon: true, expected: [{ id: 'b', login: 'bob', count: 2 }] },
]
oracleProperty<(typeof examples)[number], unknown>({
  id: community,
  law: {
    statement:
      'Remove unnamed identities before pagination and expose only counts for requested anonymous contributions.',
    authority: 'Repository community disclosure',
    limits: 'Already authorized, ordered sources.',
  },
  owns: ['src/contexts/collaboration/domain/repository-public-page.policy.ts#communityPage'],
  histories: examples,
  label: (h) => JSON.stringify(h),
  model: (h) => h.expected,
  driver(h, observe) {
    observe(
      'visible',
      communityPage(
        [
          { uid: 'withheld', count: 4 },
          { uid: 'b', count: 2 },
        ],
        new Map([['b', 'bob']]),
        { ...h, per_page: 1 },
      ),
    )
  },
  check: (_, trace, expected) =>
    differs('visible', community, trace, [{ checkpoint: 'visible', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'pages before withholding',
      law: community,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'visible', value: [] }],
    },
  ],
})

const forkLaw = 'REPO-FORK-PAGE-01'
const pages = [
  { page: 1, size: 2, denied: false, expected: ['owner/r16', 'owner/r17'] },
  { page: 1, empty: true, denied: false, expected: [] },
  { page: 1, denied: false, expected: ['owner/r16'] },
  { page: 2, denied: false, expected: ['owner/r17'] },
  { page: 3, denied: false, expected: [] },
  { page: 2, denied: true, expected: 'forbidden:Forbidden' },
]
oracleProperty<(typeof pages)[number], unknown>({
  id: forkLaw,
  law: {
    statement: 'Only matching public addresses occupy fork page slots.',
    authority: 'Repository fork disclosure',
    limits: 'Authorized source rows.',
  },
  owns: [
    'src/contexts/collaboration/application/repository-read-fork-page.query.ts#visibleForkPage',
  ],
  histories: pages,
  label: (h) => JSON.stringify(h),
  model: (h) => h.expected,
  async driver(h, observe) {
    const rows = Array.from({ length: 18 }, (_, i) => ({
      repositoryId: 'r' + i,
      ownerId: 'o',
      name: 'fork',
      createdAt: i,
      updatedAt: i,
    })).reverse()
    try {
      const result = await visibleForkPage(
        { subject: 'u' },
        h.empty ? [] : rows,
        { page: h.page, per_page: h.size ?? 1, sort: 'oldest' },
        (actor, { subject, targets }) => {
          if (
            subject !== actor.subject ||
            targets.length === 0 ||
            targets.some(
              (t: { kind: string; ownerId: string }) =>
                t.kind !== 'Repository' || t.ownerId !== 'o',
            )
          )
            throw Error('invalid address request')
          if (h.denied && targets.some((t) => t.id === 'r17'))
            return Promise.resolve({ status: 'forbidden' } as const)
          return Promise.resolve({
            status: 'ok' as const,
            addresses: targets.map((t) =>
              t.id === 'r16' || t.id === 'r17'
                ? { username: 'owner', slug: 'fork' }
                : t.id === 'r0'
                  ? { username: 'owner', slug: 'old' }
                  : null,
            ),
          })
        },
      )
      observe(
        'page',
        result.status === 'ok'
          ? result.items.map((i) => i.username + '/' + i.fork.repositoryId)
          : result.status + ':' + result.message,
      )
    } catch (error) {
      observe('page', { error: String(error) })
    }
  },
  check: (_, trace, expected) =>
    differs('page', forkLaw, trace, [{ checkpoint: 'page', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'offset before disclosure',
      law: forkLaw,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'page', value: [] }],
    },
  ],
})
