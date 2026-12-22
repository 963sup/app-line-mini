# Private delivery consent

## Purpose

Keep permission to notify separate from authentication and endpoint ownership.

```ts
privatePreferenceChange(current, oldObservation) // → previous consent unchanged
selectedActivityDestination(consent, revokedBinding) // → no private destination
```

## Scope

The decision after the user's binding is verified, before transport or persistence.

## Laws

### NOTIFY-CONSENT-01

Only a newer observation can replace the private destination. Exact replay is inert. Delivery requires enabled consent and a matching live generation for a linked channel.

## Authority

[Notification](../../../docs/domain/notification.invariants.md#rules) owns opt-in. Channel supplies the current account link. IAM verifies the principal and binding.

## Invariants

A previous generation cannot supply a current destination. Equal times cannot override a different choice.

## State Transitions

Absent to enabled, repeated, disabled, invalidated by unlink or replacement.

## Edge Cases

Time zero, unsafe time, simultaneous rebind, missing generation, old bot and a different recipient.

## Counterexamples

Re-enable with an older event or deliver through an unrelated chat after unlinking.

## Known Limitations

The table checks immutable decisions. It does not authenticate webhooks or commit writes.

## Unresolved Design Decisions

No cross-device default or new delivery channel is assumed.
