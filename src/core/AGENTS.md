# Core

- **MUST** Treat Operation authentication metadata as transport requirements only.
- **MUST** Check [Core contract ownership](README.md#全域資源契約所有權) for global resource contracts. AST import allowlists cover types, re-exports and dynamic imports; new external dependencies require explicit admission and verification.
- **MUST** Compare versions only within the same explicitly identified source stream; independent resource, content, comment and consumer sequences are not interchangeable. Separate cursor continuation from source coverage. For consecutive versions use [safe version arithmetic](resource/resource-version.core.ts). Zero has no predecessor. Callers provide evaluation time and versions; AST checks cover recognizable nondeterminism and I/O.
- **MUST** Use Standard Schema structural contracts for Operations; inbound Adapters parse, invoke named commands and map results. Application executes commands. Event subscriptions derive consumer types from source facts; reliable delivery uses source and technical Adapters.

## Shared protocol boundaries

- **MUST** Share framework-neutral pure functions and existing Operation, Resource, Principal, Event and Transaction protocols only for demonstrated common stable semantics and actual consumers. Keep named business contracts, policies and dedicated Ports in source Contexts.
- **MUST NOT** Introduce concrete business operations, resource state, authorization policies, platform SDKs, external I/O, environment reads or mutable state through shared protocols, or extract shared business models merely from similar file shapes.
- **MUST** Verify ownership and dependency rules in [README](README.md), existing consumers and applicable architecture/contract checks when changing shared protocols, including affected Operation consumers and existing Operation contract checks.

## Transaction protocol

- **MUST** Keep the shared Unit of Work execution contract and opaque [TransactionScope](transaction/transaction-scope.core.ts) in Core’s transaction module for demonstrated shared needs. Express joint commit, read consistency, callback replay and failure propagation without exposing DB Clients, native Transactions or provider options. Treat each scope as a single-attempt capability, never as data or authorization credentials retained across callbacks.
- **MUST NOT** Wrap provider types in framework-neutral names or implement transaction execution, persistence, retries or business Repository bases in Core.

- **MUST** Admit only the files in the [Core whitelist](README.md#公開入口). Core retains only the existing [conditional-write protocol](operation/README.md#conditional-writes), with eligibility and writer supplied by source Application.
- **MUST NOT** Let Core decide business authorization, run business use cases, or implement transactions. A shared response shape alone cannot justify another callback protocol.
