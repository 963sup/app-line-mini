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
