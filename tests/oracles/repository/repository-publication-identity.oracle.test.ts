/*
# 出版紀錄身份

## Purpose

共用不可變出版紀錄的公開身份與時間。

```ts
publicationIdentity(repository, { id, created_at }) // → same public identity across replays and owner transfer, update time equals creation for immutable rows
```

## Scope

已授權讀取及寫入的儲存庫出版紀錄。

## Laws

### REPO-PUBLICATION-IDENTITY-01

公開識別只取決於儲存庫及紀錄 ID，重送及移轉不改變身份。不同儲存庫隔離。不可變紀錄的更新時間等於建立時間。

## Authority

[Repository](../../domain/repository.model.md)

## Invariants

不可因讀取、重送或擁有者改變而產生新的識別或時間。

## State Transitions

建立後固定。

## Edge Cases

跨儲存庫重複請求 ID，識別包含分隔符號。

## Counterexamples

不同儲存庫使用相同請求 ID，公開識別不得相同。

## Known Limitations

授權及 HTTP 投影由整合測試驗證。

## Unresolved Design Decisions

無。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { publicationIdentity } from '../../../src/contexts/collaboration/domain/repository-publication-identity.vo.ts'

const law = 'REPO-PUBLICATION-IDENTITY-01'
const histories = [
  { repository: 'alpha', id: 'one', created: '2026-12-23T00:00:00.000Z' },
  { repository: 'beta', id: 'one', created: '2026-12-23T10:30:00.000Z' },
  { repository: 'a:b', id: 'c', created: '2020-01-01T01:02:03.000Z' },
  { repository: 'a', id: 'b:c', created: '2020-01-01T01:02:03.000Z' },
]
oracleProperty<(typeof histories)[number], unknown>({
  id: law,
  law: {
    statement:
      'Retained publication identity is repository-scoped and replay-stable; timestamps preserve the original creation.',
    authority: 'Immutable repository publication records',
    limits: 'Identity after authorization; not an authorization grant.',
  },
  owns: [
    'src/contexts/collaboration/domain/repository-publication-identity.vo.ts#publicationIdentity',
  ],
  histories,
  label: (h) => JSON.stringify(h),
  model: (h) => ({
    id: h.id,
    node_id:
      'RepositoryPublication:' + encodeURIComponent(h.repository) + ':' + encodeURIComponent(h.id),
    created_at: h.created,
    updated_at: h.created,
  }),
  driver(h, observe) {
    observe('projection', publicationIdentity(h.repository, { id: h.id, created_at: h.created }))
  },
  check: (_, trace, expected) =>
    differs('projection', law, trace, [{ checkpoint: 'projection', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'global request id without repository',
      law,
      history: { enumerated: 0 },
      corrupt: (trace) =>
        trace.map((point) => ({ ...point, value: { id: 'one', node_id: 'one' } })),
    },
  ],
})
