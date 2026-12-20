# routes

- **MUST** As driving Adapters, validate transport input and call named Inbound Ports through composed entries. Map results to protocol responses. Keep only the shared framework root and HTTP/RPC transport modules here. Page Routes belong to their owning App Pages and Layouts. Execute RPC with server-verified Principals; expectedSubject only matches the session. Preserve trust boundaries for Path, Search, SSR output and private cache.

## Operation transport boundaries

- **MUST** Server Functions (internal): serve internal UI and named App Layout Loader calls to named Operations via RPC.
- **MUST** Server Routes (external): serve external systems and clients through named HTTP APIs; preserve methods, URLs and transport contracts. Verify identity and invoke source authorization per operation.
- **MUST** Map official inbound HTTP/RPC operations to named source Operations; validate inputs, trusted Principals, resource identity and legal Resource × Action. Reject unsupported contract combinations at dispatch. The source use case decides eligibility and legal state transitions.
- **MUST** Reuse source contracts, use cases and authorization across transports for the same intent; preserve published methods, paths, status codes and compatible formats. Distinguish business operations from platform protocols.
- **MUST NOT** Implement business policies, transitions or parallel business logic in transport Routes or Adapters, or let Tools pages define cross-context business contracts.
- **MUST** Verify official entry points, input rejection and source outcomes per [routing contracts](README.md) and the [Operation guide](../../../docs/development/operations.md).

- **MUST** Keep the shared framework root free of unrelated feature implementations; HTTP handlers and Server Functions must not be mounted as UI routes.
