/*
# 重試與交易範圍隔離

## Purpose

重試與交易範圍隔離。避免中止後仍可解析交易。

```ts
withFirestoreTransactionScope(db, tx, work) // → shares the active attempt scope for the same database
firestoreTransaction(expiredScope) // → rejects an already completed attempt
```

## Scope

以不連線的物件代表原生交易與資料庫，檢查作用期、重試與外部交易。

## Laws

### TX-SCOPE-01

每次原生交易回呼建立新範圍，同庫巢狀作業共用該範圍，跨庫或重複根回呼拒絕。成功與失敗結束後舊範圍皆失效。

## Authority

TX-SCOPE-01 依據 [來源契約](../../../src/infrastructure/integrations/firebase-admin/AGENTS.md)。

## Invariants

每次原生交易回呼建立新範圍，同庫巢狀作業共用該範圍，跨庫或重複根回呼拒絕。

## State Transitions

中止 → 同一交易物件重試 → 成功，任何先前範圍都不能再解析。

## Edge Cases

中止後重試、連續成功。

## Counterexamples

校準刻意模擬中止後仍可解析交易，應由 TX-SCOPE-01 捕獲。

## Known Limitations

不代替 SDK 認證、真實提交、鎖與回滾驗證。

## Unresolved Design Decisions

本範圍沒有待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import {
  withFirestoreAttemptScope as attempt,
  withFirestoreTransactionScope as join,
  firestoreTransaction as resolveScope,
} from '../../../src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { transactionScopeBrand } from '../../../src/core/transaction/transaction-scope.core.ts'
import type { TransactionScope } from '../../../src/core/transaction/transaction-scope.core.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'

function live(scope: TransactionScope) {
  try {
    resolveScope(scope)
    return true
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return false
  }
}
async function rejected(fn: () => Promise<unknown>) {
  try {
    await fn()
    return false
  } catch (error) {
    return error instanceof Error
  }
}
const law = 'TX-SCOPE-01'
const histories = fc.array(fc.boolean(), { minLength: 1, maxLength: 8 })
oracleProperty<typeof histories extends fc.Arbitrary<infer H> ? H : never, unknown>({
  id: law,
  law: {
    statement:
      '每次原生交易回呼建立新範圍，同庫巢狀作業共用該範圍，跨庫或重複根回呼拒絕。成功與失敗結束後舊範圍皆失效。',
    authority: 'src/infrastructure/integrations/firebase-admin/AGENTS.md',
    limits: '不代替 SDK 認證、真實提交、鎖與回滾驗證。',
  },
  owns: [
    'src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts#bind',
    'src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts#withFirestoreAttemptScope',
    'src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts#withFirestoreTransactionScope',
    'src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts#firestoreTransaction',
  ],
  histories: {
    arbitrary: histories,
    fixedSeeds: [42],
    runs: 60,
    fixed: [
      { name: '中止後重試', history: [true, false, true] },
      { name: '連續成功', history: [false, false] },
    ],
  },
  model(h) {
    return h.map((abort) => ({
      fresh: true,
      db: true,
      transaction: true,
      joined: true,
      foreignDenied: true,
      nestedDenied: true,
      abort,
      expired: true,
      external: true,
      externalExpired: true,
      brand: true,
      returned: true,
      scoped: true,
      overlap: true,
    }))
  },
  async driver(h, observe) {
    try {
      const db = {} as Firestore,
        tx = {} as Transaction
      const previous = new Set<TransactionScope>()
      const results = []
      for (const abort of h) {
        const failure = new Error('abort')
        const state: Record<string, boolean> = {}
        try {
          const result = await attempt(db, tx, async (scope) => {
            state.brand = scope[transactionScopeBrand]
            state.fresh = !previous.has(scope) && [...previous].every((old) => !live(old))
            previous.add(scope)
            const handles = resolveScope(scope)
            state.db = handles.db === db
            state.transaction = handles.transaction === tx
            state.joined = await join(db, tx, (s) => s === scope)
            state.foreignDenied = await rejected(() => join({} as Firestore, tx, () => true))
            state.nestedDenied = await rejected(() => attempt(db, tx, () => true))
            if (abort) throw failure
            return 7
          })
          state.returned = result === 7
          state.abort = false
        } catch (error) {
          if (error !== failure) throw error
          state.returned = true
          state.abort = true
        }
        state.expired = [...previous].every((old) => !live(old))
        // A temporary adapter binding must not displace an overlapping SDK root.
        let release = () => {}
        const gate = new Promise<void>((resolve) => {
          release = resolve
        })
        let root: Promise<boolean> | undefined
        const external = await join(db, tx, (s) => {
          root = attempt(db, tx, async (canonical) => {
            await gate
            return join(db, tx, (nested) => nested === canonical)
          })
          state.external = live(s) && !previous.has(s)
          return s
        })
        release()
        state.overlap = (await root) === true
        state.scoped = previous.has(external) === false && external[transactionScopeBrand]
        state.externalExpired = !live(external)
        results.push(state)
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
      name: '中止後仍可解析交易',
      law,
      history: { fixed: '中止後重試' },
      corrupt(trace) {
        const value = structuredClone(trace[0].value) as Array<{ expired: boolean }>
        value[0].expired = false
        return [{ checkpoint: 'result', value }]
      },
    },
  ],
})
