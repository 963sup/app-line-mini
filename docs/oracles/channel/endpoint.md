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
