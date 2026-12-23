# Repository workflow execution

## Purpose

Protect a pinned attempt from replay and inconsistent completion.

```ts
finishRun(input, staleAttempt, 12, cancel) // → stale attempt cannot complete run
executeJobs(graph, 2, executeStep, first) // → retries descendants of failed job and retains independent successes
```

## Scope

Repository execution decisions on immutable run histories.

## Laws

### REPO-ACTIONS-01

A stale worker or an invalid history cannot complete an attempt.

### REPO-ACTIONS-02

A failed job blocks normal dependants. A retry repeats its descendants and retains independent successes.

### REPO-ACTIONS-03

Reject malformed graphs and forged step outcomes before work or reuse. Retained jobs keep their actual attempt of origin.

### REPO-ACTIONS-04

Only a valid pinned run may advance monotonically. Completion preserves timing, job results, artifact and retry provenance.

## Authority

Repository Actions cancellation, retry and monotonic execution requirements.

## Invariants

Only the current attempt can change. Its start cannot precede its queue time.

## State Transitions

Queue, cancel, retry and reject a stale completion.

## Edge Cases

Equal timestamps, stale attempt and contradictory timing.

## Counterexamples

A queued attempt already has a start but cancellation overwrites its state.

## Known Limitations

Firestore contention is outside the pure decision.

## Unresolved Design Decisions

None for these transitions.
