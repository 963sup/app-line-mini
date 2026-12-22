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
