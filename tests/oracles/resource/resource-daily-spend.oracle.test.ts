/*
# Daily Spend

## Purpose

Protect Channel's daily inference capacity decision.

```ts
reserveDailySpend(3, 3, 5) // → null
reserveDailySpend(2, 3, 5) // → 5
```

## Scope

reserveDailySpend on immutable input snapshots.

## Laws

### RES-CAP-01

Reserve a positive integral maximum within remaining daily capacity. Invalid or excessive requests have no effect.

## Authority

Channel domain, reserveDailySpend decision and the ownership transfer.

## Invariants

Reject the invalid example without changing the supplied facts.

## State Transitions

Compare each decision and its original inputs with the approved table.

## Edge Cases

over, exact, spare, zero use, empty, negative, negative request, fractional, unsafe, negative cap.

## Counterexamples

excess reserved.

## Known Limitations

Caller authentication and storage transactions are checked separately.

## Unresolved Design Decisions

None within this decision.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { reserveDailySpend } from '../../../src/contexts/communication/domain/channel-conversation-daily-budget.vo.ts'

const id = 'RES-CAP-01'
const histories: Array<{
  name: string
  args: Parameters<typeof reserveDailySpend>
  expected: unknown
}> = [
  { name: 'over', args: [3, 3, 5], expected: null },
  { name: 'exact', args: [2, 3, 5], expected: 5 },
  { name: 'spare', args: [2, 1, 5], expected: 3 },
  { name: 'zero use', args: [0, 2, 4], expected: 2 },
  { name: 'empty', args: [0, 0, 5], expected: null },
  { name: 'negative', args: [-1, 2, 5], expected: null },
  { name: 'negative request', args: [2, -1, 5], expected: null },
  { name: 'fractional', args: [0, 1.5, 5], expected: null },
  { name: 'unsafe', args: [0, 3, 9007199254740992], expected: null },
  { name: 'negative cap', args: [1, 1, -1], expected: null },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement:
      'Reserve a positive integral maximum within remaining daily capacity. Invalid or excessive requests have no effect.',
    authority: 'channel charter',
    limits: 'Pure decision only.',
  },
  owns: [
    'src/contexts/communication/domain/channel-conversation-daily-budget.vo.ts#reserveDailySpend',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => [h.expected, h.args],
  driver(h, observe) {
    const args = structuredClone(h.args)
    let result: unknown
    try {
      result = reserveDailySpend(...args)
    } catch {
      result = 'unexpected exception'
    }
    observe('result', [result, args])
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'excess reserved',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'result', value: [6, histories[0].args] }],
    },
  ],
})
