# Pinned work evidence

## Purpose

An Issue reference cannot authorize a file, and a later head cannot replace the recorded edition.

```ts
matchesFileRevision(repositoryId, revisionId, row, { fileId }) // → false when evidence belongs to another file
pinnedRevision(attempt, repositoryId, fileId, revisionId) // → no identity when the exact revision is absent
```

## Scope

Read the exact Resource.Information revision in the authorized Repository attempt. The Issue writer owns the relationship and returns only success or rejection.

## Laws

### RES-REF-01

A reference needs live authority and the exact source, scope, asset and revision. Return identity only. Missing or different evidence cannot validate the work.

## Authority

Resource Information fixed references and Repository issue evidence (resource.model.md, File domain contract).

## Invariants

The Repository operation supplies the work and purpose. The source lookup uses the caller's attempt and the exact immutable key, even if a newer head exists.

## State Transitions

Look up the request key, check a fixed edition, and attempt to link that evidence to currently authorized work.

## Edge Cases

Revoked or archived Repository, absent Issue, whitespace identities, missing source, newer head, another repository and mismatched file.

## Counterexamples

A receipt belongs to another file, or two matching but malformed file IDs are treated as valid historical evidence.

## Known Limitations

A native transaction fixture checks the real adapter's scope, keys, reads and writes. SDK grants, transaction retries and storage availability need the existing Information E2E and publication laws.

## Unresolved Design Decisions

No replacement or restoration of missing evidence is implied.
