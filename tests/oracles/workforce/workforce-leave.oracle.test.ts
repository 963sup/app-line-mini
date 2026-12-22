/*
# Leave

## Purpose

Protect the workforce decision across the ownership transfer.

```ts
requestLeave({ id: 'r', subject: 'u', from: 3, until: 5, requestedAt: 1 }) // → pending
requestLeave({ id: 'r', subject: 'u', from: 3, until: 3, requestedAt: 1 }) // → invalid
```

## Scope

requestLeave on immutable input snapshots.

## Laws

### WFL-01

A nonblank request and subject with valid observation time and positive duration can only enter pending.

## Authority

Workforce domain, requestLeave decision and the Phase 5 transfer register.

## Invariants

Reject the invalid example without changing the supplied facts.

## State Transitions

Compare each decision and its original inputs with the approved table.

## Edge Cases

zero, reverse, blank, actor, early, valid.

## Counterexamples

empty interval approved.

## Known Limitations

Caller authentication and storage transactions are checked separately.

## Unresolved Design Decisions

None within this decision.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { requestLeave } from '../../../src/contexts/operations/domain/workforce-leave.aggregate.ts'

const id = 'WFL-01'
const histories: Array<{ name: string; args: Parameters<typeof requestLeave>; expected: unknown }> =
  [
    {
      name: 'zero',
      args: [{ id: 'r', subject: 'u', from: 3, until: 3, requestedAt: 1 }],
      expected: { status: 'invalid' },
    },
    {
      name: 'reverse',
      args: [{ id: 'r', subject: 'u', from: 3, until: 2, requestedAt: 1 }],
      expected: { status: 'invalid' },
    },
    {
      name: 'blank',
      args: [{ id: ' ', subject: 'u', from: 3, until: 5, requestedAt: 1 }],
      expected: { status: 'invalid' },
    },
    {
      name: 'actor',
      args: [{ id: 'r', subject: ' ', from: 3, until: 5, requestedAt: 1 }],
      expected: { status: 'invalid' },
    },
    {
      name: 'early',
      args: [{ id: 'r', subject: 'u', from: 3, until: 5, requestedAt: -1 }],
      expected: { status: 'invalid' },
    },
    {
      name: 'valid',
      args: [{ id: 'r', subject: 'u', from: 3, until: 5, requestedAt: 1 }],
      expected: {
        status: 'ok',
        leave: { id: 'r', subject: 'u', from: 3, until: 5, requestedAt: 1, status: 'pending' },
      },
    },
  ]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement:
      'A nonblank request and subject with valid observation time and positive duration can only enter pending.',
    authority: 'workforce charter',
    limits: 'Pure decision only.',
  },
  owns: ['src/contexts/operations/domain/workforce-leave.aggregate.ts#requestLeave'],
  histories,
  label: (h) => h.name,
  model: (h) => [h.expected, h.args],
  driver(h, observe) {
    const args = structuredClone(h.args)
    let result: unknown
    try {
      result = requestLeave(...args)
    } catch {
      result = 'unexpected exception'
    }
    observe('result', [result, args])
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'empty interval approved',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'result', value: [{ status: 'ok' }, histories[0].args] }],
    },
  ],
})
