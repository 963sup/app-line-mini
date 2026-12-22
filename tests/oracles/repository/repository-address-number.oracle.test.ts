/*
# 儲存庫共用編號

## Purpose

讓同一儲存庫內的 Issue 與 Pull Request 可使用同一種短引用。

```ts
nextWorkNumber(0, []) // → first positive number
parseWorkReference('0') // → rejected
repositoryLocator(owner, repository, transferredRepository) // → rejects old owner
repositoryPaths(owner, name) // → same encoded owner and name in web and API paths
```

## Scope

已取得建立權限的單次交易，包含舊版獨立配號的 Pull Request。

分類讀寫須核對解析地址與當下歸屬。

## Laws

### REPO-NUMBER-01

新編號須大於所有既有編號，並取符合條件的最小正安全整數。拒絕無效計數。

### REPO-REFERENCE-01

短引用限正整數。跨儲存庫引用應保留完整擁有者與名稱，拒絕缺漏的路徑及不安全的編號。

### REPO-LOCATOR-01

擁有者與儲存庫識別必須共同指向目前資源。移轉後，舊擁有者不得取得新的分類讀寫範圍。

### REPO-PATH-01

同一公開名稱的網頁與 API 路徑須共用相同的兩個編碼區段，保留大小寫，拒絕區段外溢。

## Authority

[GitHub references](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/autolinked-references-and-urls)

## Invariants

同一交易中的編號、內容與收據共同提交。重送沿用原始收據。

## State Transitions

任一類型建立成功都會推進相同儲存庫的計數器。

## Edge Cases

空集合、非連續編號、舊資料重號、安全整數上限。

## Counterexamples

已有 Issue 1 且無 PR 時，以 PR 數量加一會重複使用 1。

## Known Limitations

定位與配號決策由獨立輸入驗證。競爭寫入及收據由交易測試驗證。

## Unresolved Design Decisions

歷史重號保留原始類型與編號，無類型的歧義引用拒絕解析。
*/
import {
  repositoryLocator,
  repositoryPaths,
} from '../../../src/contexts/collaboration/domain/repository-address.vo.ts'
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  nextWorkNumber,
  parseWorkReference,
} from '../../../src/contexts/collaboration/domain/repository-work-number.vo.ts'

const id = 'REPO-NUMBER-01'
const histories = [
  { last: 1, pulls: [], expected: 2 },
  { last: 0, pulls: [], expected: 1 },
  { last: 7, pulls: [1, 3], expected: 8 },
  { last: 2, pulls: [7, 1], expected: 8 },
  { last: 4, pulls: [4], expected: 5 },
  { last: 0, pulls: [0], expected: null },
  { last: -1, pulls: [], expected: null },
  { last: 0, pulls: [1.5], expected: null },
  { last: 2.5, pulls: [], expected: null },
  { last: Number.MAX_SAFE_INTEGER - 1, pulls: [], expected: Number.MAX_SAFE_INTEGER },
  { last: Number.MAX_SAFE_INTEGER, pulls: [], expected: null },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement:
      'Allocate the least safe positive integer above all retained work numbers or reject.',
    authority: 'GitHub scoped references',
    limits: 'One repository transaction snapshot.',
  },
  owns: ['src/contexts/collaboration/domain/repository-work-number.vo.ts#nextWorkNumber'],
  histories,
  label: (h) => JSON.stringify(h),
  model: (h) => h.expected,
  driver(h, observe) {
    observe('number', nextWorkNumber(h.last, h.pulls) ?? null)
  },
  check: (_, trace, expected) =>
    differs('number', id, trace, [{ checkpoint: 'number', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'reuses issue one',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'number', value: 1 }],
    },
  ],
})

const referenceId = 'REPO-REFERENCE-01'
const refs = [
  { value: '#1', expected: { number: 1 } },
  { value: 'A/B#9', expected: { owner: 'a', repo: 'b', number: 9 } },
  {
    value: 'a'.repeat(39) + '/Demo.JS#123',
    expected: { owner: 'a'.repeat(39), repo: 'demo.js', number: 123 },
  },
  ...[
    '',
    'A/B#0',
    'A/B#01',
    'A//B#2',
    '../R#1',
    'a_b/R#2',
    'A/..#1',
    'a'.repeat(40) + '/B#1',
    'a#3',
    '#9007199254740992',
  ].map((value) => ({ value, expected: null })),
]
oracleProperty<(typeof refs)[number], unknown>({
  id: referenceId,
  law: {
    statement: 'Preserve the scope and canonical decimal number of a work reference.',
    authority: 'GitHub references',
    limits: 'Parsing alone grants no access.',
  },
  owns: ['src/contexts/collaboration/domain/repository-work-number.vo.ts#parseWorkReference'],
  histories: refs,
  label: (h) => JSON.stringify(h.value),
  model: (h) => h.expected,
  driver(h, observe) {
    try {
      observe('reference', parseWorkReference(h.value) ?? null)
    } catch {
      observe('reference', 'threw')
    }
  },
  check: (_, trace, expected) =>
    differs('reference', referenceId, trace, [{ checkpoint: 'reference', value: expected }]) ??
    pass,
  calibrations: [
    {
      name: 'drops the namespace',
      law: referenceId,
      history: { enumerated: 1 },
      corrupt: () => [{ checkpoint: 'reference', value: { number: 9 } }],
    },
  ],
})

const locatorId = 'REPO-LOCATOR-01'
const locators = [
  { owner: 'org:a', repository: 'r', current: 'org:a', expected: true },
  { owner: 'org:a', repository: 'r', current: 'org:b', expected: false },
  { owner: 'org:a', repository: '', current: 'org:a', expected: false },
  { owner: '', repository: 'r', current: '', expected: false },
]
oracleProperty<(typeof locators)[number], unknown>({
  id: locatorId,
  law: {
    statement:
      'A repository locator requires both identifiers and the current owner must match the resolved owner.',
    authority: 'Repository ownership',
    limits: 'Same repository lookup, before transaction authorization.',
  },
  owns: ['src/contexts/collaboration/domain/repository-address.vo.ts#repositoryLocator'],
  histories: locators,
  label: (h) => JSON.stringify(h),
  model: (h) => (h.expected ? { ownerId: h.owner, repositoryId: h.repository } : null),
  driver(h, observe) {
    observe('locator', repositoryLocator(h.owner, h.repository, h.current) ?? null)
  },
  check: (_, trace, expected) =>
    differs('locator', locatorId, trace, [{ checkpoint: 'locator', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'accepts transferred repository',
      law: locatorId,
      history: { enumerated: 1 },
      corrupt: () => [{ checkpoint: 'locator', value: { ownerId: 'org:a', repositoryId: 'r' } }],
    },
  ],
})

const pathId = 'REPO-PATH-01'
const paths = [
  { owner: 'Acme', name: 'Demo.v2', web: '/Acme/Demo.v2', api: '/api/repos/Acme/Demo.v2' },
  {
    owner: 'a b',
    name: '分/組#1',
    web: '/a%20b/%E5%88%86%2F%E7%B5%84%231',
    api: '/api/repos/a%20b/%E5%88%86%2F%E7%B5%84%231',
  },
  { owner: 'a/b', name: 'x%2Fy', web: '/a%2Fb/x%252Fy', api: '/api/repos/a%2Fb/x%252Fy' },
]
oracleProperty<(typeof paths)[number], unknown>({
  id: pathId,
  law: {
    statement:
      'Web and REST repository paths preserve identical case-sensitive, individually encoded segments.',
    authority: 'Public repository namespace',
    limits: 'Projection does not authorize or validate a route.',
  },
  owns: ['src/contexts/collaboration/domain/repository-address.vo.ts#repositoryPaths'],
  histories: paths,
  label: (h) => JSON.stringify(h),
  model: (h) => ({ html_url: h.web, url: h.api }),
  driver(h, observe) {
    observe('paths', repositoryPaths(h.owner, h.name))
  },
  check: (_, trace, expected) =>
    differs('paths', pathId, trace, [{ checkpoint: 'paths', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'unescaped owner segment',
      law: pathId,
      history: { enumerated: 2 },
      corrupt: () => [
        { checkpoint: 'paths', value: { html_url: '/a/b/x%252Fy', url: '/api/repos/a/b/x%252Fy' } },
      ],
    },
  ],
})
