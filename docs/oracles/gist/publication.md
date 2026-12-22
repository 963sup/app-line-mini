# Gist publication and revision

## Purpose

Protect account library behavior through the ownership transfer.

```ts
visibleGists(rows, 'owner', reader) // → public entries in descending update order
changeGist(rows, staleRevisionCommand, newId, now) // → rejected without replacing the entry
```

## Scope

Public projection and the library decision at a fixed time.

## Laws

### GIST-01

A reader sees public entries in descending update order. Owners also see private entries. Only a current revision may replace or remove its entry. Creation consumes one of thirty slots. Valid requests return a decision without throwing.

## Authority

Published account.gist operations and the personal library charter.

## Invariants

Conflicts and missing targets produce no replacement. Successful edits preserve identity and increment revision once.

## State Transitions

Create, revise, remove and read without changing the original snapshot.

## Edge Cases

Empty library, full library, last slot, missing item, newer and older revisions.

## Counterexamples

A stale deletion succeeds. A public projection includes private content.

## Known Limitations

Authentication, transaction retries and account deletion are separate obligations.

## Unresolved Design Decisions

None for this transfer.
