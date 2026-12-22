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
