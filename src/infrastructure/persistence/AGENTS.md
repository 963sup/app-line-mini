# persistence

- **MUST** Bound reads by authorization, ordering and pagination semantics; check missing values, null, versions and absent documents. Keep potentially racing checks and writes in one transaction.

## Data models, indexes and contention

- **MUST** Adapters own document/table mapping, validation, stable keys, indexes, conditional writes and cursors per consumer Ports and source contracts.
- **MUST** Join the same native transaction when a scope exists, rather than opening another. Delegate new transaction entry points to shared Unit of Work/Integration; preserve source-required read snapshots, reauthorization, atomic commit, replay and conflict semantics.
- **MUST** Arrange contention keys by the smallest consistency boundary; avoid updating unnecessary global shared documents for each operation. Index actual queries; stable ordering and cursors cannot arbitrarily omit or duplicate items after insertion. Measure latency, retries and contention before sharding or other expansion.
- **MUST** Preserve source-required strong consistency, history, versions and sequences. Projections serve queries under rebuildability, coverage and invalidation contracts; they cannot decide commands without authoritative eligibility. [Firestore wiring](../integrations/firebase/README.md)
