# File publication and recovery

## Purpose

Protect retained revision bytes when a publication acknowledgement is lost.

```ts
publishRepositoryFile(intent, unauthorizedPorts) // → no staging
publishFileRevision(stage, commitWithUnknownOutcome, discard) // → does not discard on unconfirmed commit
```

## Scope

Publication attempt, independent source authorization, transaction port and cleanup callback.

## Laws

### RES-PUB-01

Only an authorized attempt may stage. Discard only its own unused object after an acknowledged result. Never delete on an unknown commit.

## Authority

Resource Information file publication, ADR-0011.

## Invariants

Pass the authorized generation and prepared command to the writer. No storage path in the repository reply.

## State Transitions

Read grant, stage once, attempt commit, then keep or discard according to the acknowledgement.

## Edge Cases

Source removed, binding changed, lost acknowledgement, cleanup failure and replay with a different object.

## Counterexamples

The writer commits then throws. Deleting the staged path would break the original reference.

## Known Limitations

The writer must atomically reauthorize. The storage provider must stage into a new path. Emulator tests inspect both.

## Unresolved Design Decisions

Retention of objects whose publication cannot be proven requires a separate reconciliation policy.
