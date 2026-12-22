/*
# 核銷披露與獨立審核

## Purpose

核銷披露與獨立審核。避免申請人自我核准。

```ts
readExpenseClaim(claim, unauthorizedAccess, exists) // → no claim
manageExpenseClaim(command, selfReviewAccess, store, exists) // → no review write
```

## Scope

從庫資格到案件讀取、申報重送、核准及駁回。

## Laws

### RES-EXP-01

只有在籍申請人或管理者可讀有效憑證案件。只有另一位有權管理者可審核未封存且版本相符的待審件。失效憑證只准駁回，拒絕與相同申報重送不得寫入。

## Authority

RES-EXP-01 依據 [來源契約](../../../docs/domain/resource.model.md#domain-financial-model)。

## Invariants

只有在籍申請人或管理者可讀有效憑證案件。

## State Transitions

待審轉為核准或駁回後再次審核必須衝突。

## Edge Cases

全部角色、版本、收據與終態。

## Counterexamples

校準刻意模擬申請人自我核准，應由 RES-EXP-01 捕獲。

## Known Limitations

合成交易提供角色與證據存在性，不驗證 IAM 實際取證或並發。

## Unresolved Design Decisions

本範圍沒有待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import {
  expenseClaimAccess,
  expenseClaimRepositoryAccess,
  readExpenseClaim,
} from '../../../src/contexts/operations/application/resource-expense-claim-access.service.ts'
import { manageExpenseClaim } from '../../../src/contexts/operations/application/resource-manage-expense-claim.command.ts'
import type { ExpenseClaim } from '../../../src/contexts/operations/domain/resource-financial-expense-claim.aggregate.ts'

const cases = Array.from({ length: 256 }, (_, i) => i)
function scenario(i: number) {
  return {
    role: i % 4,
    self: !!(i & 4),
    archived: !!(i & 8),
    valid: !!(i & 16),
    stale: !!(i & 32),
    approve: !!(i & 64),
    closed: !!(i & 128),
  }
}
const law = 'RES-EXP-01'
const histories = fc.array(fc.integer({ min: 0, max: 255 }), { minLength: 1, maxLength: 256 })
oracleProperty<typeof histories extends fc.Arbitrary<infer H> ? H : never, unknown>({
  id: law,
  law: {
    statement:
      '只有在籍申請人或管理者可讀有效憑證案件。只有另一位有權管理者可審核未封存且版本相符的待審件。失效憑證只准駁回，拒絕與相同申報重送不得寫入。',
    authority: 'docs/domain/resource.model.md#domain-financial-model',
    limits: '合成交易提供角色與證據存在性，不驗證 IAM 實際取證或並發。',
  },
  owns: [
    'src/contexts/operations/application/resource-expense-claim-access.service.ts#expenseClaimRepositoryAccess',
    'src/contexts/operations/application/resource-expense-claim-access.service.ts#expenseClaimAccess',
    'src/contexts/operations/application/resource-expense-claim-access.service.ts#readExpenseClaim',
  ],
  histories: {
    arbitrary: histories,
    fixedSeeds: [42],
    runs: 60,
    fixed: [{ name: '全部角色、版本、收據與終態', history: cases }],
  },
  model(h) {
    return h.map((i) => {
      const { role, self, archived, valid, stale, approve, closed } = scenario(i)
      const member = role === 1 || role === 2,
        manager = role === 2
      const review = manager && !self && !closed && !archived
      const visible = member && valid && (self || manager)
      const status =
        !manager || archived
          ? 'forbidden'
          : !review || stale
            ? 'conflict'
            : approve && !valid
              ? 'invalid'
              : 'ok'
      const replay =
        !member || archived ? 'forbidden' : !self || closed ? 'conflict' : valid ? 'ok' : 'invalid'
      return [
        member,
        manager,
        member,
        member && !archived,
        visible
          ? [
              review,
              {
                id: 'x',
                description: 'taxi',
                amount: 100,
                currency: 'TWD',
                evidence: { fileId: 'f', revisionId: 'r' },
                version: 1,
                submitter: 'u',
                state: closed ? 'approved' : 'pending',
              },
            ]
          : null,
        replay,
        status,
        status === 'ok' ? [approve ? 'approved' : 'rejected', 2, 'v', 'conflict', 1] : [0],
      ]
    })
  },
  async driver(h, observe) {
    try {
      const results = []
      for (const i of h) {
        const { role, self, archived, valid, stale, approve, closed } = scenario(i)
        const ownerId = role === 3 ? 'personal' : 'organization:o'
        const access = expenseClaimRepositoryAccess(
          { ownerId, archived, ownerAccess: role === 0 ? undefined : { canManage: role !== 1 } },
          self ? 'u' : 'v',
        )
        const { canRead, canWrite } = expenseClaimAccess(access)
        const data = {
          id: 'x',
          description: 'taxi',
          amount: 100,
          currency: 'TWD' as const,
          evidence: { fileId: 'f', revisionId: 'r' },
        }
        let claim: ExpenseClaim = {
          ...data,
          version: 1,
          submitter: 'u',
          state: closed ? 'approved' : 'pending',
        }
        const writes: Array<ExpenseClaim> = []
        const store = {
          read: () => Promise.resolve(claim),
          save: (r: ExpenseClaim) => {
            writes.push(r)
            claim = r
          },
        }
        const exists = () => Promise.resolve(valid)
        const view = await readExpenseClaim(claim, access, exists)
        const replay = await manageExpenseClaim(
          { ...data, ownerId, action: 'submit' },
          access,
          store,
          exists,
        )
        const cmd = {
          id: 'x',
          ownerId,
          action: approve ? ('approve' as const) : ('reject' as const),
          version: stale ? 2 : 1,
        }
        const r = await manageExpenseClaim(cmd, access, store, exists)
        const post =
          r.status === 'ok'
            ? [
                claim.state,
                claim.version,
                claim.reviewer,
                (await manageExpenseClaim({ ...cmd, version: 2 }, access, store, exists)).status,
                writes.length,
              ]
            : [writes.length]
        results.push([
          access.organizationMember,
          access.canManage,
          canRead,
          canWrite,
          view ? [view.canReview, view.record] : null,
          replay.status,
          r.status,
          post,
        ])
      }
      observe('result', results)
    } catch (error) {
      observe('result', { threw: error instanceof Error ? error.name : 'unknown' })
    }
  },
  check: (_, trace, expected) =>
    differs('result', law, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: '申請人自我核准',
      law,
      history: { fixed: '全部角色、版本、收據與終態' },
      corrupt(trace) {
        const value = structuredClone(trace[0].value) as Array<Array<unknown>>
        value[86][6] = 'ok'
        return [{ checkpoint: 'result', value }]
      },
    },
  ],
})
