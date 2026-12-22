/*
# Follow

## Purpose

Protect the social decision across the ownership transfer.

```ts
canFollowProfile('u', 'u') // → false
canFollowProfile('u', 'v') // → true
```

## Scope

canFollowProfile on immutable input snapshots.

## Laws

### SOC-01

Only a distinct profile may be followed.

## Authority

Social domain, canFollowProfile decision and the Phase 5 transfer register.

## Invariants

Reject the invalid example without changing the supplied facts.

## State Transitions

Compare each decision and its original inputs with the approved table.

## Edge Cases

self, different.

## Counterexamples

self accepted.

## Known Limitations

Caller authentication and storage transactions are checked separately.

## Unresolved Design Decisions

None within this decision.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { canFollowProfile } from '../../../src/contexts/engagement/domain/social-follow.entity.ts'

const id = 'SOC-01'
const histories: Array<{
  name: string
  args: Parameters<typeof canFollowProfile>
  expected: unknown
}> = [
  { name: 'self', args: ['a', 'a'], expected: false },
  { name: 'different', args: ['a', 'b'], expected: true },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement: 'Only a distinct profile may be followed.',
    authority: 'social charter',
    limits: 'Pure decision only.',
  },
  owns: ['src/contexts/engagement/domain/social-follow.entity.ts#canFollowProfile'],
  histories,
  label: (h) => h.name,
  model: (h) => [h.expected, h.args],
  driver(h, observe) {
    const args = structuredClone(h.args)
    let result: unknown
    try {
      result = canFollowProfile(...args)
    } catch {
      result = 'unexpected exception'
    }
    observe('result', [result, args])
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'self accepted',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'result', value: [true, histories[0].args] }],
    },
  ],
})
