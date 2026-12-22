# Session identity

## Purpose

Distinguish proof of a live account from permission to project its name or end all sessions.

```ts
sessionIdentity(readDeletedProfile).principal({ uid: 'a' }) // → undefined
sessionIdentity(readLiveProfile).mayRevokeAll({ uid: 'a' }, { uid: 'b' }) // → false
```

## Scope

Provider verification succeeds or supplies no actor. The IAM service must read the profile on every use.

## Laws

### IAM-SESSION-01

Principal and projection require a live account. Projection also needs a name. Global revocation requires two credentials identifying that same live account.

## Authority

[IAM identity](../../../docs/domain/iam.invariants.md#domain-rules) and [session recovery](../../../docs/design/platform/session-recovery.md).

## Invariants

No stale identity on replay and no profile access through conflicting credentials.

## State Transitions

For each profile state check a fresh subject, projection, and matching and mismatched revocation. Repeat after removal.

## Edge Cases

Missing credentials, missing display name, orphaned name on a deleted profile, and same versus foreign account.

## Counterexamples

Cross-account revocation despite a valid local session.

## Known Limitations

The verifier and profile store are simulated. Cookie creation and provider revocation are separate effects.

## Unresolved Design Decisions

No additional access rights follow from a session.
