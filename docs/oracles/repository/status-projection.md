# Repository status publication projection

## Purpose

Project the recorded creator of an authorized status, without substituting the
reader, and address the immutable retained revision.

```ts
statusProjection(record, repositoryId, repositoryUrl, request, new Map()) // → creator and avatar null when no public name is available
```

## Scope

REST projection after repository authorization and public-name resolution.

## Laws

### REPO-STATUS-PROJECTION-01

A status exposes its retained revision URL and its original creator's public
identity when available; otherwise both creator and avatar are null. Replay
preserves record identity and creation time.

## Authority

[GitHub REST commit statuses](https://docs.github.com/en/rest/commits/statuses)
and the local status response contract; Repository publication facts.

## Invariants

No invented account for a withheld or unassigned public name. The retained
revision, not the requested ref, determines the URL.

## State Transitions

Name resolution changes without changing the stored creator or revision.

## Edge Cases

Unknown public name, renamed account and repository, encoded revision.
A corrupt source lacking a retained revision cannot yield a successful status.

## Counterexamples

A status produced by one user is read by another; the reader is not the creator.

## Known Limitations

Pure projection only: authorization and name lookup are separate decisions.

## Unresolved Design Decisions

None for these fields.
