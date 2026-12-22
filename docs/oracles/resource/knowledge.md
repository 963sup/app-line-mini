# Knowledge publication and fixed evidence

## Purpose

Check the reply, evidence lookup and staged write of operateKnowledgeEntry.

```ts
operateKnowledgeEntry('actor', command, ports) // → no transition when manager authority is revoked
operateKnowledgeEntry('actor', sameDraft, ports) // → no write for exact replay
```

## Scope

One source-authorized transaction attempt, including draft replay and withdrawal after evidence loss.

## Laws

### RES-KNOW-01

Only the current manager can advance an unarchived entry one step at its expected version. An exact draft replay writes nothing. Every disclosed entry requires the original evidence and current read rights, with unpublished entries restricted to managers and withdrawn entries hidden.

## Authority

docs/domain/resource.model.md, Knowledge entries and 知識條目與證據.

## Invariants

The entry retains both the claim and the fixed file revision. Withdrawal must remain possible without that evidence.

## State Transitions

Draft, verification, publication and withdrawal preserve prior attribution. Only publication admits ordinary readers.

## Edge Cases

Ownership generation mismatch, lost read access, archive, stale version, exhausted version and changed replay intent.

## Counterexamples

A reader after withdrawal cannot see the claim even if its file is still readable. The original manager cannot publish after losing management rights.

## Known Limitations

The repository and generation facts are supplied by ports. Storage, Firestore conflict retries and HTTP projection require separate integration checks.

## Unresolved Design Decisions

No expiry schedule or alternative evidence sources are assumed.
