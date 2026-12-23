/*
# 儲存庫公開範圍

## Purpose

擁有者調整公開範圍時，獨立驗證公開版本，避免舊命令覆蓋目前狀態。

```ts
changeRepositoryPublication(current, { visible: true, version: staleVersion }) // → no stale publication
changeRepositoryPublication(archived, { visible: false, version }) // → withdrawal remains eligible
```

## Scope

已授權的單一儲存庫。REST 與 RPC 使用相同決策。

## Laws

### REPO-PUBLICATION-01

只允許依現行公開版本寫入。緊鄰的相同結果可重送。封存後只能收回公開。

### REPO-TRANSFER-01

Transfers reset access and visibility, fence stale receipts and advance each revision exactly once.

## Authority

[Repository](../../domain/repository.model.md)

## Invariants

一般設定版本不能取代公開版本。

## State Transitions

初始版本為零。成功寫入遞增一次，重送不變。

## Edge Cases

封存、過期、未來版本與整數上限。

## Counterexamples

公開版本為 2，請求版本為 0，即使結果相同也拒絕。

## Known Limitations

驗證交易內決策。帳戶權限與讀回結果由整合測試驗證。

## Unresolved Design Decisions

內部可見性依企業資格判定，不能以公開旗標表示。
*/
import * as governance from '../../../src/contexts/collaboration/domain/repository-governance.policy.ts'
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { changeRepositoryPublication } from '../../../src/contexts/collaboration/domain/repository-governance.policy.ts'

const id = 'REPO-PUBLICATION-01'
const histories = [
  {
    at: 0,
    prior: false,
    version: 0,
    visible: true,
    archived: false,
    expected: { visible: true, version: 1 },
  },
  { at: 1, prior: true, version: 0, visible: true, archived: false, expected: 'replay' },
  { at: 1, prior: true, version: 0, visible: false, archived: false, expected: null },
  { at: 2, prior: true, version: 0, visible: true, archived: false, expected: null },
  { at: 2, prior: false, version: 3, visible: true, archived: false, expected: null },
  {
    at: 2,
    prior: true,
    version: 2,
    visible: false,
    archived: true,
    expected: { visible: false, version: 3 },
  },
  { at: 2, prior: false, version: 2, visible: true, archived: true, expected: null },
  {
    at: Number.MAX_SAFE_INTEGER,
    prior: false,
    version: Number.MAX_SAFE_INTEGER,
    visible: true,
    archived: false,
    expected: null,
  },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement:
      'Only the observed visibility version can advance. Archived repositories cannot publish.',
    authority: 'Repository visibility and archival policy',
    limits: 'Single authorized snapshot.',
  },
  owns: [
    'src/contexts/collaboration/domain/repository-governance.policy.ts#changeRepositoryPublication',
  ],
  histories,
  label: (h) => JSON.stringify(h),
  model: (h) => h.expected,
  driver(h, observe) {
    observe(
      'publication',
      changeRepositoryPublication(
        {
          governanceVersion: 9,
          archived: h.archived,
          ...(h.at > 0 && { visibility: { visible: h.prior, version: h.at } }),
        },
        { visible: h.visible, version: h.version },
      ) ?? null,
    )
  },
  check: (_, trace, expected) =>
    differs('publication', id, trace, [{ checkpoint: 'publication', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'archives allow publication',
      law: id,
      history: { enumerated: 6 },
      corrupt: () => [{ checkpoint: 'publication', value: { visible: true, version: 3 } }],
    },
  ],
})

oracleProperty<number, unknown>({
  id: 'REPO-TRANSFER-01',
  law: {
    statement:
      'Transfers reset access and visibility, fence stale receipts and advance each revision exactly once.',
    authority: 'repository-governance.policy public contract',
    limits: 'Pure inputs and returned values, without storage.',
  },
  owns: [
    'src/contexts/collaboration/domain/repository-governance.policy.ts#matchesRepositoryCreation',
    'src/contexts/collaboration/domain/repository-governance.policy.ts#matchesRepositoryMove',
    'src/contexts/collaboration/domain/repository-governance.policy.ts#nextGovernanceVersion',
    'src/contexts/collaboration/domain/repository-governance.policy.ts#transferRepositoryOwnership',
  ],
  histories: [0],
  label: () => 'boundary matrix',
  model: () => [
    [true, false, false],
    [3, undefined, 'replay', 3, undefined],
    [true, false, false, false, false, false, false, false],
    [
      {
        ownerId: 'b',
        ownerGeneration: 2,
        governanceVersion: 3,
        accessVersion: 4,
        visibility: { visible: false, version: 5 },
        teamReads: [],
        directReaders: [],
        directRoles: [],
      },
      {
        ownerId: 'b',
        ownerGeneration: 2,
        governanceVersion: 3,
        accessVersion: 4,
        visibility: { visible: false, version: 1 },
        teamReads: [],
        directReaders: [],
        directRoles: [],
      },
      ...Array(8).fill(undefined),
    ],
  ],
  driver(_history, observe) {
    try {
      const api = governance

      const max = Number.MAX_SAFE_INTEGER
      const root = {
        ownerId: 'a',
        ownerGeneration: 1,
        governanceVersion: 2,
        accessVersion: 3,
        archived: false,
        visibility: { visible: true, version: 4 },
      }
      const move = { sourceOwnerId: 'a', destinationOwnerId: 'b', expectedVersion: 2 }
      const receipt = { ...move, destinationGeneration: 1 }
      const replay = (change: Partial<typeof receipt> = {}, generation = 1, ownerId = 'b') =>
        api.matchesRepositoryMove({ ...root, ownerGeneration: generation, ownerId }, move, {
          ...receipt,
          ...change,
        })
      const transfer = (
        patch: Partial<typeof root>,
        intent: Parameters<typeof api.transferRepositoryOwnership>[1] = move,
      ) => api.transferRepositoryOwnership({ ...root, ...patch }, intent)
      const fresh = { ...root, ownerGeneration: 0 }
      observe('matrix', [
        [
          api.matchesRepositoryCreation(fresh, 'a'),
          api.matchesRepositoryCreation(fresh, 'b'),
          api.matchesRepositoryCreation(root, 'a'),
        ],
        [
          api.nextGovernanceVersion(root),
          api.nextGovernanceVersion({ ...root, archived: true }),
          api.nextGovernanceVersion(root, false),
          api.nextGovernanceVersion(root, true),
          api.nextGovernanceVersion({ ...root, governanceVersion: max }),
        ],
        [
          replay(),
          replay({ sourceOwnerId: 'x' }),
          replay({ destinationOwnerId: 'x' }),
          replay({ expectedVersion: 3 }),
          replay({ destinationGeneration: 2 }),
          replay({ destinationGeneration: 0 }, 0),
          replay({ destinationGeneration: 1.5 }, 1.5),
          replay({}, 1, 'x'),
        ],
        [
          transfer({}),
          transfer({ visibility: undefined }, { ...move, expectedVersion: undefined }),
          transfer({ archived: true }),
          transfer({ ownerId: 'x' }),
          transfer({}, { ...move, destinationOwnerId: 'a' }),
          transfer({ ownerGeneration: max }),
          transfer({ governanceVersion: max }, { ...move, expectedVersion: max }),
          transfer({ accessVersion: max }),
          transfer({ visibility: { visible: false, version: max } }),
          transfer({}, { ...move, expectedVersion: 0 }),
        ],
      ])
    } catch (error) {
      observe('unexpected exception', String(error))
    }
  },
  check: (_, trace, expected) =>
    differs('matrix', 'REPO-TRANSFER-01', trace, [{ checkpoint: 'matrix', value: expected }]) ??
    pass,
  calibrations: [
    {
      name: 'lost decisions',
      law: 'REPO-TRANSFER-01',
      history: { enumerated: 0 },
      corrupt: () => [],
    },
  ],
})
