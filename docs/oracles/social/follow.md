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
