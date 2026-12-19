# Daily Spend

## Purpose

Protect the resource decision across the ownership transfer.

## Scope

reserveDailySpend on immutable input snapshots.

## Laws

### RES-CAP-01

Reserve a positive integral maximum within remaining daily capacity. Invalid or excessive requests have no effect.

## Authority

Resource domain, reserveDailySpend decision and the Phase 5 transfer register.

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
