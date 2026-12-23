# Repository Watch window

## Purpose

Repository Watch owns the current recipient subscription window and eligible
activity kinds. Its checkpoint observes the effective window after each change
and the decision for activity before, at and after that window.

```ts
changeWatch(undefined, { mode: 'all' }, 10) // → active since 10
watchesActivity({ since: 10, policy: { mode: 'all' } }, 'issue', 9) // → false
```

## Scope

Pure subscription policy changes and activity eligibility.

## Laws

### NTF-WATCH-01

Every legal change returns a decision without throwing. A first watch or changed policy starts a new window; reading and replaying the
same effective policy preserve the window. Ending a watch closes the window.
Only selected activity at or after the current window is eligible. Ignoring retains a policy with no eligible activity.

## Authority

[Repository subscription](../../../docs/domain/repository.model.md#model-23) and
[Notification subscription](../../../docs/domain/notification.model.md#domain-subscription-cases).

## Invariants

Only activity within the current selected window qualifies.

## State Transitions

The reference model represents policies by a set of eligible kinds and the
start of the current window. Histories enumerate ordered pairs of changes,
including the same custom policy in different orders, cancellation and reads.
The driver observes the actual policy window and activity results. The checker
compares each transition with the independent set model.

## Edge Cases

Read, cancellation, empty custom selection, duplicate and reordered kinds, and exact time boundary.

## Counterexamples

Replaying an unchanged watch resets its start and excludes previously eligible activity.

## Known Limitations

The decision alone does not grant repository read access or establish delivery,
transaction persistence, or the REST subscription response.

## Unresolved Design Decisions

None for the adopted window law.
