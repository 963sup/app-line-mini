# LINE credential exchange

## Purpose

Prevent a login from manufacturing an identity or minting a credential for stale evidence.

```ts
exchangeLineLogin('input', undefined, ports) // → no enrollment when verified subject has no binding or referral
```

## Scope

Application exchange after HTTP decoding. Observe the provider calls, binding reads, enrollment and credential issue.

## Laws

### IAM-EXCHANGE-01

Only a verified subject with a registered binding and available token can sign in. Enrollment requires an explicit referral on an unregistered subject and a new binding read.

## Authority

[IAM login contract](../../../docs/domain/iam.invariants.md#ports).

## Invariants

An unverified subject never reaches storage. A conflict never authorizes enrollment.

## State Transitions

Unregistered to enrolled to reread. Conflicting and absent bindings remain denied.

## Edge Cases

A denied token, stale conflict, referral for an already bound subject, and absent referral.

## Counterexamples

A stale enrollment reply mints a token without a binding reread.

## Known Limitations

No provider I/O or persistence. Credential validation and authorization of the bound account are upstream.

## Unresolved Design Decisions

No additional path into account creation is assumed.
