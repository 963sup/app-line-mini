# Authorized file queries

## Purpose

Keep hidden assets and storage paths out of file summaries and download replies.

```ts
readFiles(undefined, unauthorizedPorts) // → no records
downloadRevision(resolveAuthorizedRevision, readBody) // → only name and body of the exact authorized revision
```

## Scope

List, history, digest validation and download orchestration on scoped read ports.

## Laws

### RES-READ-01

An inaccessible source returns no records. A download can use only an authorized exact revision and exposes only its name and body.

## Authority

Resource Information file queries and download contract.

## Invariants

No storage lookup for invalid or invisible revisions. No latest-version substitution. Distinguish empty inventory from inaccessible inventory.

## State Transitions

Query a scope, resolve the caller's revision and observe storage access.

## Edge Cases

Tied titles, empty history, invalid digest, missing object and provider failure.

## Counterexamples

A denied lookup reads a previously cached object.

## Known Limitations

Transaction isolation and actual actor access require Emulator checks.

## Unresolved Design Decisions

No recovery of missing bytes.
