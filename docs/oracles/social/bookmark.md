# Bookmark

## Purpose

Protect the social bookmark decision across the ownership transfer.

```ts
changeSavedSponsors([], 'a', true, false) // → not-found
changeSavedSponsors(['a', 'b'], 'a', false, false) // → ok, ids ['b']
```

## Scope

changeSavedSponsors on immutable input snapshots.

## Laws

### SPN-01

Saving requires publication and at most 100 distinct entries. Removal survives withdrawal.

## Authority

Social domain, changeSavedSponsors decision and the Phase 5 transfer register.

## Invariants

Reject the invalid example without changing the supplied facts.

## State Transitions

Compare each decision and its original inputs with the approved table.

## Edge Cases

withdrawn, last slot, full, replay, withdrawn removal, remove absent.

## Counterexamples

withdrawal ignored.

## Known Limitations

Caller authentication and storage transactions are checked separately.

## Unresolved Design Decisions

None within this decision.
