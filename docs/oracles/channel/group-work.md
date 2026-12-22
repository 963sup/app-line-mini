# Group work progress and repository rights

## Purpose

Keep progress previews and persisted transitions consistent even when a writer cannot review.

```ts
advanceWork(current, deliverChange, 'actor', 42) // → no delivery until the report is complete
canAdvanceWork(returnedReport, 'check') // → false until delivered again
```

## Scope

One active group binding with current repository access facts.

## Laws

### WORK-GROUP-01

Only a complete report can be delivered. Check precedes acceptance. Return reopens the report. Read, write, maintain and access management rights remain distinct.

## Authority

Channel group binding and LINE group work.

## Invariants

A successful step stores the actor, time and trimmed note and advances one safe version.

## State Transitions

Enumerate every step at entry, partial and complete report, delivery, check and acceptance.

## Edge Cases

Stale and overflowing versions, blank and long notes, missing and fractional progress.

## Counterexamples

A writer at 99 percent cannot deliver. Full access to an archived repository permits reading only.

## Known Limitations

Binding generation, presence, Project management and atomic audit writes need integration tests.

## Unresolved Design Decisions

None for the current workflow.
