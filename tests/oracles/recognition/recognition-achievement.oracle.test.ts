/*
# Achievement

## Purpose

Protect the recognition decision across the ownership transfer.

```ts
issueAchievement({ reason: 'reopened', actorId: 'u', occurredAt: 17 }) // → undefined
issueAchievement({ reason: 'completed', actorId: 'u', occurredAt: 17 }) // → badge for u at 17
```

## Scope

issueAchievement on immutable input snapshots.

## Laws

### REC-01

Only explicit completion yields a badge for the actor at the event instant.

## Authority

Recognition domain, issueAchievement decision and the Phase 5 transfer register.

## Invariants

Reject the invalid example without changing the supplied facts.

## State Transitions

Compare each decision and its original inputs with the approved table.

## Edge Cases

duplicate, completed, reopened.

## Counterexamples

badge on duplicate.

## Known Limitations

Caller authentication and storage transactions are checked separately.

## Unresolved Design Decisions

None within this decision.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { issueAchievement } from '../../../src/contexts/engagement/domain/recognition-achievement-issue-achievement.entity.ts'

const id = 'REC-01'
const histories: Array<{
  name: string
  args: Parameters<typeof issueAchievement>
  expected: unknown
}> = [
  {
    name: 'duplicate',
    args: [{ reason: 'duplicate', actorId: 'u', occurredAt: 17 }],
    expected: undefined,
  },
  {
    name: 'completed',
    args: [{ reason: 'completed', actorId: 'u', occurredAt: 17 }],
    expected: { uid: 'u', badge: 'first-completed-issue', earnedAt: 17 },
  },
  {
    name: 'reopened',
    args: [{ reason: 'reopened', actorId: 'u', occurredAt: 17 }],
    expected: undefined,
  },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement: 'Only explicit completion yields a badge for the actor at the event instant.',
    authority: 'recognition charter',
    limits: 'Pure decision only.',
  },
  owns: [
    'src/contexts/engagement/domain/recognition-achievement-issue-achievement.entity.ts#issueAchievement',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => [h.expected, h.args],
  driver(h, observe) {
    const args = structuredClone(h.args)
    let result: unknown
    try {
      result = issueAchievement(...args)
    } catch {
      result = 'unexpected exception'
    }
    observe('result', [result, args])
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'badge on duplicate',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'result', value: [{}, histories[0].args] }],
    },
  ],
})
