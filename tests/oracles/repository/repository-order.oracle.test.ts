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
import * as pulls from '../../../src/contexts/collaboration/contracts/repository-version-control-list-pulls.contract.ts'
import * as forks from '../../../src/contexts/collaboration/contracts/repository-version-control-list-forks.contract.ts'

const id = 'REPO-ORDER-01'
const histories = [
  { sort: 'updated', expected: [2, 3, 1, 4] },
  { sort: 'popularity', expected: [1, 2, 3, 4] },
  { sort: 'long-running', expected: [2] },
  { sort: 'stargazers', expected: [2, 1] },
  { sort: 'watchers', expected: [2, 1] },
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
    if (sort === 'stargazers' || sort === 'watchers') {
      observe(
        'order',
        forks
          .orderedForks(
            [
              { repositoryId: '1', createdAt: 2, stars: 0 },
              { repositoryId: '2', createdAt: 1, stars: 4 },
            ],
            sort,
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
      pulls
        .orderedPulls(rows, { sort, direction: 'desc' }, Date.UTC(2026, 2, 31))
        .map((x) => x.request.number),
    )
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
