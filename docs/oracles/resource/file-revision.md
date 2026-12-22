# Immutable file revision receipts

## Purpose

Prevent a reused request from publishing to a different file.

```ts
filePublication(row, command, version, true) // → rejects new revision when archived
filePublication(row, replayCommand, version, false) // → replay only for identical file, revision, bytes, name and creation title
```

## Scope

Normalized file writes, head comparison and immutable receipts within an authorized repository.

## Laws

### RES-REV-01

Only the same file, version, bytes, name and creation title may replay. New revisions require a matching head and an active repository.

## Authority

Resource Information file revisions, ADR-0011.

## Invariants

A receipt cannot fall through to a fresh write. Version one is reserved for creation.

## State Transitions

Normalize, derive the successor, distinguish publish from replay or conflict and select the title for a new head.

## Edge Cases

One byte, four MiB, empty and long titles, stale and exhausted versions, archived repository.

## Counterexamples

A receipt for a different file matches the same actor, request, name, bytes and version.

## Known Limitations

Storage identity, grant revocation and commit races need separate checks.

## Unresolved Design Decisions

No repair of inconsistent historical rows.
