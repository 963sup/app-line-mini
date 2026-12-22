/*
# Financial receipt reconciliation

## Purpose

Prevent a different movement from authorizing a budget refund.

```ts
matchesGrant(original, 'g', 0) // → false
matchesReversal(reversal, id, original) // → only a distinct, linked, equal-and-opposite reversal matches
```

## Scope

Named receipt projection and exact grant and compensation matching.

## Laws

### RES-RCP-01

A named source and intent must match. A positive integral grant is cancelled only by a different, equal and opposite linked reversal.

## Authority

Resource financial reconciliation, ADR-0011.

## Invariants

Never project an unrelated intent. Neither matching amount nor matching identity alone suffices.

## State Transitions

Observe immutable grant then proposed reversal. No account writes.

## Edge Cases

Wrong type, identity, source, delta, link, fraction and unsafe integer.

## Counterexamples

A second transaction with the right delta links to another grant.

## Known Limitations

Issuer, holder and caller checks precede this projection. Atomicity needs separate adapter tests.

## Unresolved Design Decisions

None for this comparison.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  financialReceipt,
  isPositivePoints,
  matchesGrant,
  matchesReversal,
} from '../../../src/contexts/operations/domain/resource-financial-receipt.vo.ts'
import type { FinancialReceipt } from '../../../src/contexts/operations/domain/resource-financial-receipt.vo.ts'

const id = 'RES-RCP-01'
const grant: FinancialReceipt = { id: 'g', type: 'grant', delta: 9 }
const reversal: FinancialReceipt = { id: 'r', type: 'reverse', delta: -9, reversalOf: 'g' }
const target = {
  transactionId: 'r',
  organizationId: 'o',
  enterpriseId: 'e',
  financeIntentId: 'f',
  userId: 'u',
}
const row = { ...reversal, sourceOrganizationId: 'o', financeIntentId: 'f' }
type History = {
  name: string
  source?: Partial<typeof row>
  g?: Partial<FinancialReceipt>
  r?: Partial<FinancialReceipt>
  rid?: string
  amount?: number
  expected: unknown
}
const histories: Array<History> = [
  { name: 'wrong link', r: { reversalOf: 'other' }, expected: [reversal, true, false] },
  { name: 'match', expected: [reversal, true, true] },
  { name: 'wrong intent', source: { financeIntentId: 'other' }, expected: [null, true, true] },
  {
    name: 'wrong organization',
    source: { sourceOrganizationId: 'other' },
    expected: [null, true, true],
  },
  { name: 'wrong transaction', source: { id: 'other' }, expected: [null, true, true] },
  { name: 'wrong grant id', g: { id: 'x' }, expected: [reversal, false, false] },
  { name: 'deduction', g: { type: 'deduct' }, expected: [reversal, false, false] },
  { name: 'short grant', g: { delta: 8 }, expected: [reversal, false, false] },
  { name: 'wrong requested amount', amount: 8, expected: [reversal, false, true] },
  { name: 'same id', rid: 'g', r: { id: 'g' }, expected: [reversal, true, false] },
  { name: 'wrong reversal id', r: { id: 'x' }, expected: [reversal, true, false] },
  { name: 'wrong reversal kind', r: { type: 'deduct' }, expected: [reversal, true, false] },
  { name: 'short return', r: { delta: -8 }, expected: [reversal, true, false] },
  { name: 'wrong sign', r: { delta: 9 }, expected: [reversal, true, false] },
  ...[0, -1, 0.5, 9007199254740992].map((amount) => ({
    name: 'invalid ' + amount,
    amount,
    g: { delta: amount },
    r: { delta: -amount },
    expected: [reversal, false, false],
  })),
]
oracleProperty<History, unknown>({
  id,
  law: {
    statement:
      'A named source and intent must match. A positive integral grant is cancelled only by a different, equal and opposite linked reversal.',
    authority: 'Resource financial reconciliation',
    limits: 'Authorized holder, immutable rows only.',
  },
  owns: [
    'src/contexts/operations/domain/resource-financial-receipt.vo.ts#financialReceipt',
    'src/contexts/operations/domain/resource-financial-receipt.vo.ts#isPositivePoints',
    'src/contexts/operations/domain/resource-financial-receipt.vo.ts#matchesGrant',
    'src/contexts/operations/domain/resource-financial-receipt.vo.ts#matchesReversal',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => [h.expected, [false, false, false, true]],
  driver(h, observe) {
    const original = { ...grant, ...h.g }
    observe('proof', [
      [
        financialReceipt(target, { ...row, ...h.source }) ?? null,
        matchesGrant(original, 'g', h.amount ?? 9),
        matchesReversal({ ...reversal, ...h.r }, h.rid ?? 'r', original),
      ],
      [
        isPositivePoints(null),
        isPositivePoints(undefined),
        isPositivePoints(0),
        isPositivePoints(1),
      ],
    ])
  },
  check: (_, trace, expected) =>
    differs('proof', id, trace, [{ checkpoint: 'proof', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'unlinked refund',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [
        {
          checkpoint: 'proof',
          value: [
            [reversal, true, true],
            [false, false, false, true],
          ],
        },
      ],
    },
  ],
})
