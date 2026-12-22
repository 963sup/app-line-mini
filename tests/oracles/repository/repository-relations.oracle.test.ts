/*
# 儲存庫關係授權

## Purpose

所有關係使用目前擁有者與讀取資格，管理用關係不可由一般讀者取得。

```ts
relationDecision('current', foreignOwnerAccess, { admin: false, write: false }) // → rejects mismatched owner
relationDecision('current', archivedAccess, { admin: false, write: true }) // → no writes to archived repository
```

## Scope

已完成身分驗證的資源查詢與寫入。

## Laws

### REPO-RELATION-01

擁有者與讀取資格同時成立才可存取。封存禁止寫入，管理資料另需管理權。

## Authority

[Repository](../../domain/repository.model.md)

## Invariants

無讀取權或舊地址一律隱藏。寫權不等於管理權。

## State Transitions

移轉或撤銷後重新查驗。封存保留讀取。

## Edge Cases

撤銷、封存、管理權與寫權分離。

## Counterexamples

移轉後原成員仍可讀取，舊擁有者地址仍須拒絕。

## Known Limitations

交易與端點由整合測試驗證。

## Unresolved Design Decisions

無。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { relationDecision } from '../../../src/contexts/collaboration/domain/repository-relation.policy.ts'

const id = 'REPO-RELATION-01'
const histories = []
for (let bits = 0; bits < 128; bits++)
  histories.push({
    ownerId: bits & 1 ? 'old' : 'current',
    canRead: !!(bits & 2),
    archived: !!(bits & 4),
    canWrite: !!(bits & 8),
    canManageAccess: !!(bits & 16),
    write: !!(bits & 32),
    admin: !!(bits & 64),
  })
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement:
      'Hide stale ownership or revoked reads, deny archived writes and keep management independent of write access.',
    authority: 'Repository current permissions',
    limits: 'One transaction snapshot.',
  },
  owns: ['src/contexts/collaboration/domain/repository-relation.policy.ts#relationDecision'],
  histories,
  label: (h) => JSON.stringify(h),
  model: (h) =>
    !h.canRead || h.ownerId === 'old'
      ? 'not-found'
      : (!h.admin || h.canManageAccess) && (!h.write || (h.canWrite && !h.archived))
        ? 'ok'
        : 'forbidden',
  driver(h, observe) {
    observe('access', relationDecision('current', h, h))
  },
  check: (_, trace, expected) =>
    differs('access', id, trace, [{ checkpoint: 'access', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'accepts revoked read',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'access', value: 'ok' }],
    },
  ],
})
