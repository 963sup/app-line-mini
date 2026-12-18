# persistence

- **MUST** Persistence Adapters resolve opaque scopes internally and own document/table mapping, validation, stable keys, indexes, conditional writes and cursors per consumer Ports and source contracts.

- **MUST NOT** Define eligibility, transition, recipient, business order or replay policy. Apply source predicates through the admitted persistence contract against current facts. Verify both rejection and success with the same read scope, bounds and write preconditions.

- **MUST** Bound reads by authorization, ordering and pagination semantics; check missing values, null, versions and absent documents. Keep potentially racing checks and writes in one transaction.

## Data models, indexes and contention

- **MUST** Join the same native transaction when a scope exists, rather than opening another. Delegate new transaction entry points to shared Unit of Work/Integration; preserve source-required read snapshots, reauthorization, atomic commit, replay and conflict semantics.
- **MUST** Arrange contention keys by the smallest consistency boundary; avoid updating unnecessary global shared documents for each operation. Index actual queries; stable ordering and cursors cannot arbitrarily omit or duplicate items after insertion. Measure latency, retries and contention before sharding or other expansion.
- **MUST** Preserve source-required strong consistency, history, versions and sequences. Projections serve queries under rebuildability, coverage and invalidation contracts; they cannot decide commands without authoritative eligibility. [Firestore wiring](../integrations/firebase/README.md)

- **MUST** Open native Firestore transactions only through the shared runFirestoreTransaction executor inside Infrastructure. Preserve original read-only, readTime, write and retry options. Join the root attempt's scope for collaborating adapters; never retain it beyond the attempt. Application and Bootstrap use opaque UnitOfWork / readFirestoreSnapshot and consumer Ports, not native executor callbacks.
- **MUST** Preserve resource ownership checks when changing technical transaction entry points; the architecture scanner must recognize native transaction callback receivers and collection paths through the shared executor.

- **MUST** Preserve persisted identity encodings. Use the shared stableTupleKey for the existing SHA-256 ordered JSON tuple encoding; keep source-selected components and normalization unchanged. Other raw-string/byte digests have distinct input contracts.
- **MUST** Keep physical continuation distinct from returned projection. Document-ID pagination over an already authorized source derives continuation from scanned source rows before business filtering; an empty filtered page is not evidence of exhaustion.

- **MUST** Use named database capabilities and the source public contract. Keep the [existing LINE storage mappings](../README.md#infrastructure-standard) limited to their recorded edges until the owning persistence adapter uses an injected codec or neutral record contract.
- **MUST NOT** Initiate network delivery, poll a worker, or dispatch subscriber workflows from persistence. Demonstrate abort leaves no partial source write and replay preserves the original identity.
