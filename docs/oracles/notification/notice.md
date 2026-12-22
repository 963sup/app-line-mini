# Notice

## Purpose

Protect the notification decision across the ownership transfer.

```ts
isNoticeField('read') // → true
isNoticeField('ownerId') // → false
```

## Scope

isNoticeField on immutable input snapshots.

## Laws

### NTF-01

Only read, done, saved and subscribed are writable notice fields.

## Authority

Notification domain, isNoticeField decision and the Phase 5 transfer register.

## Invariants

Reject the invalid example without changing the supplied facts.

## State Transitions

Compare each decision and its original inputs with the approved table.

## Edge Cases

owner, done, read, saved, subscribed.

## Counterexamples

owner accepted.

## Known Limitations

Caller authentication and storage transactions are checked separately.

## Unresolved Design Decisions

None within this decision.
