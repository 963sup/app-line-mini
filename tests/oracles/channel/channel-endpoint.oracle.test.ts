/*
# Endpoint

## Purpose

Protect the channel decision across the ownership transfer.

```ts
acceptsObservation(2, 3, { changed: 2, subject: 'a', bot: 'b', state: 'closed' }) // → false (duplicate observation)
```

## Scope

acceptsObservation on immutable input snapshots.

## Laws

### CH-END-01

An integral observation must be newer than the binding, at or before the current time, and strictly younger than five minutes.

## Authority

Channel domain, acceptsObservation decision and the Phase 5 transfer register.

## Invariants

Reject the invalid example without changing the supplied facts.

## State Transitions

Compare each decision and its original inputs with the approved table.

## Edge Cases

expiry, last instant, now, future, fraction, stale, duplicate, later, too old.

## Counterexamples

expired accepted.

## Known Limitations

Caller authentication and storage transactions are checked separately.

## Unresolved Design Decisions

None within this decision.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { acceptsObservation } from '../../../src/contexts/communication/domain/channel-endpoint-chat-link.aggregate.ts'

const id = 'CH-END-01'
const histories: Array<{
  name: string
  args: Parameters<typeof acceptsObservation>
  expected: unknown
}> = [
  { name: 'expiry', args: [1, 300001], expected: false },
  { name: 'last instant', args: [1, 300000], expected: true },
  { name: 'now', args: [2, 2], expected: true },
  { name: 'future', args: [2, 1], expected: false },
  { name: 'fraction', args: [1.5, 2], expected: false },
  {
    name: 'stale',
    args: [1, 3, { changed: 2, subject: 'a', bot: 'b', state: 'closed' }],
    expected: false,
  },
  {
    name: 'duplicate',
    args: [2, 3, { changed: 2, subject: 'a', bot: 'b', state: 'closed' }],
    expected: false,
  },
  {
    name: 'later',
    args: [3, 4, { changed: 2, subject: 'a', bot: 'b', state: 'closed' }],
    expected: true,
  },
  { name: 'too old', args: [0, 600000], expected: false },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement:
      'An integral observation must be newer than the binding, at or before the current time, and strictly younger than five minutes.',
    authority: 'channel charter',
    limits: 'Pure decision only.',
  },
  owns: [
    'src/contexts/communication/domain/channel-endpoint-chat-link.aggregate.ts#acceptsObservation',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => [h.expected, h.args],
  driver(h, observe) {
    const args = structuredClone(h.args)
    let result: unknown
    try {
      result = acceptsObservation(...args)
    } catch {
      result = 'unexpected exception'
    }
    observe('result', [result, args])
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'expired accepted',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'result', value: [true, histories[0].args] }],
    },
  ],
})
