# Account removal and deferred identity delivery

## Purpose

An external deletion failure must never undo an accepted account removal.

```ts
stageProfileRemoval(ports) // → no removal writes when a live membership exists
deliverIdentityDeletion('d', delivery) // → external failure remains recoverable
```

## Scope

The IAM removal command, staged writes, claimed delivery attempt, completion, reporting and retry.

## Laws

### IAM-DELETE-01

Live membership, ownership, missing account or unresolved cleanup bars every removal write. Accepted removal stages all cleanup and delivery together. External failures remain recoverable after commit.

## Authority

[IAM account removal contract](../../../docs/domain/iam.invariants.md#ports).

## Invariants

Only a claimed attempt can remove the identity or finalize its own receipt. A failed delivery is reported and counted.

## State Transitions

Blocked, staged, committed, claimed and delivered or rescheduled. A claim failure cannot report successful delivery.

## Edge Cases

No claim, attempt zero, failed provider, one failed retry among three jobs.

## Counterexamples

Returning a failed account removal after a committed deletion with a failed external call.

## Known Limitations

Synthetic transaction and delivery ports. No proof of a durable commit, lease isolation or remote provider effect.

## Unresolved Design Decisions

The persistence layer determines the schedule and claims.
