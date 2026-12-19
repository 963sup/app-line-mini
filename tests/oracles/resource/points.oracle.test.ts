/*
# 點數帳戶與重送沖銷

## Purpose

點數帳戶與重送沖銷。避免發放重送重複入帳。

## Scope

帳戶轉移與單一持有人依序發放、重送、沖銷。

## Laws

### RES-PTS-01

發行者與持有人共同識別零餘額帳戶。異動不得為零、欠款或溢位，成功才推進序號。同一發放與沖銷各只入帳一次，撤權後不得沿用回執。

## Authority

RES-PTS-01 依據 [來源契約](../../../src/contexts/operations/resource/domain/financial/points/model.md)。

## Invariants

發行者與持有人共同識別零餘額帳戶。

## State Transitions

從零發放後餘額增加，原交易完整沖銷後歸零，重送不新增分錄。

## Edge Cases

重送發放及回沖、最大安全餘額。

## Counterexamples

校準刻意模擬發放重送重複入帳，應由 RES-PTS-01 捕獲。

## Known Limitations

使用合成交易 Store，不驗證並行提交、委派與外部持久化。

## Unresolved Design Decisions

本範圍沒有待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import {
  applyPointsDelta,
  initialPointsAccount,
  matchesHolder,
} from '../../../src/contexts/operations/resource/domain/financial/points/account/points-account.ts'
import type { PointsAccount } from '../../../src/contexts/operations/resource/domain/financial/points/account/points-account.ts'
import { pointsReceiptIdentity } from '../../../src/contexts/operations/resource/domain/financial/points/transaction/points-transaction.ts'
import type { PointsTransaction } from '../../../src/contexts/operations/resource/domain/financial/points/transaction/points-transaction.ts'
import { changePoints } from '../../../src/contexts/operations/resource/application/commands/financial/manage-points.ts'
import type { PointsStore } from '../../../src/contexts/operations/resource/application/ports/out/financial/points-store.ts'

const issuer = 'enterprise:e'
const max = Number.MAX_SAFE_INTEGER
const invalid = [
  [0, 0, 0],
  [0, 1, -1],
  [max, 1, 1],
  [0, max, 1],
  [-1, 1, 2],
  [1.5, 1, 1],
  [2, 1, 0.5],
  [max + 1, 1, -2],
  [0, 0, max + 1],
  [max, 1, -max - 1],
]
function unexpected(): never {
  throw new Error('unexpected store operation')
}
const law = 'RES-PTS-01'
const histories = fc.tuple(
  fc.integer({ min: 1, max: 10000 }),
  fc.array(fc.oneof(fc.integer({ min: -20, max: 20 }), fc.constantFrom(max, -max)), {
    minLength: 1,
    maxLength: 16,
  }),
)
oracleProperty<typeof histories extends fc.Arbitrary<infer H> ? H : never, unknown>({
  id: law,
  law: {
    statement:
      '發行者與持有人共同識別零餘額帳戶。異動不得為零、欠款或溢位，成功才推進序號。同一發放與沖銷各只入帳一次，撤權後不得沿用回執。',
    authority: 'src/contexts/operations/resource/domain/financial/points/model.md',
    limits: '使用合成交易 Store，不驗證並行提交、委派與外部持久化。',
  },
  owns: [
    'src/contexts/operations/resource/domain/financial/points/account/points-account.ts#initialPointsAccount',
    'src/contexts/operations/resource/domain/financial/points/account/points-account.ts#matchesHolder',
    'src/contexts/operations/resource/domain/financial/points/account/points-account.ts#applyPointsDelta',
  ],
  histories: {
    arbitrary: histories,
    fixedSeeds: [42],
    runs: 60,
    fixed: [
      { name: '重送發放及回沖', history: [5, [5, -5, 0, -1, 1]] },
      { name: '最大安全餘額', history: [1, [max, 1, -max, 2]] },
    ],
  },
  model(h) {
    const [n, steps] = h
    let sum = 0n,
      version = 0
    const account = { enterpriseId: issuer, userId: 'u', balance: 0, version: 0 }
    const history = steps.map((d) => {
      const next = sum + BigInt(d)
      if (!d || next < 0n || next > 9007199254740991n) return null
      sum = next
      return { ...account, balance: Number(sum), version: ++version }
    })
    return {
      account,
      holders: [true, false, false],
      invalid: invalid.map(() => null),
      history,
      receipts: [
        ['ok', n, 1],
        ['ok', n, 1],
        ['conflict', n, 1],
        ['ok', 0, 2],
        ['ok', 0, 2],
        ['conflict', 0, 2],
        ['forbidden', 0, 2],
      ],
      ledger: [
        [n, n, 1],
        [-n, 0, 2],
      ],
    }
  },
  async driver(h, observe) {
    try {
      const [n, steps] = h
      const account = initialPointsAccount(issuer, 'u')
      let current = account
      const history = steps.map((d) => {
        const next = applyPointsDelta(current, d)
        if (next) current = next
        return next ?? null
      })
      let wallet: PointsAccount | undefined
      const rows: Array<PointsTransaction> = []
      const store: PointsStore = {
        readProgram: () =>
          Promise.resolve({ enterpriseId: issuer, name: 'P', createdBy: 'a', createdAt: 1 }),
        readAccount: () => Promise.resolve(wallet),
        readTransaction: (id) => Promise.resolve(rows.find((t) => t.id === id)),
        transactionId: (u, c) => JSON.stringify([u, ...pointsReceiptIdentity(c)]),
        append: (a, t) => {
          wallet = a
          rows.push(t)
        },
        createProgram: unexpected,
        listTransactions: unexpected,
        readAuthorization: unexpected,
        saveAuthorization: unexpected,
      }
      const grant = {
        action: 'grant' as const,
        requestId: '00000000-0000-4000-8000-000000000001',
        amount: n,
        reason: 'award',
      }
      const reverse = {
        action: 'reverse' as const,
        transactionId: store.transactionId('u', grant),
        reason: 'undo',
      }
      const commands = [
        grant,
        grant,
        { ...grant, amount: n + 1 },
        reverse,
        reverse,
        { ...reverse, transactionId: store.transactionId('u', reverse) },
        grant,
      ]
      const receipts = []
      for (const [i, cmd] of commands.entries()) {
        const r = await changePoints(
          'u',
          cmd,
          {
            issuerId: issuer,
            actorId: 'a',
            canManage: i !== 6,
            targetMember: true,
            canGrant: false,
            legacy: false,
            canReadHistory: false,
          },
          store,
          i + 2,
        )
        receipts.push([r.status, (await store.readAccount('u'))?.balance, rows.length])
      }
      observe('result', {
        account,
        holders: [
          matchesHolder(account, issuer, 'u'),
          matchesHolder(account, issuer, 'x'),
          matchesHolder(account, 'enterprise:x', 'u'),
        ],
        invalid: invalid.map(
          ([balance, version, d]) => applyPointsDelta({ ...account, balance, version }, d) ?? null,
        ),
        history,
        receipts,
        ledger: rows.map((t) => [t.delta, t.balanceAfter, t.version]),
      })
    } catch (error) {
      observe('result', { threw: error instanceof Error ? error.name : 'unknown' })
    }
  },
  check: (_, trace, expected) =>
    differs('result', law, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: '發放重送重複入帳',
      law,
      history: { fixed: '重送發放及回沖' },
      corrupt(trace) {
        const value = structuredClone(trace[0].value) as { receipts: Array<Array<unknown>> }
        value.receipts[1] = ['ok', 10, 2]
        return [{ checkpoint: 'result', value }]
      },
    },
  ],
})
