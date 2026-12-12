# routes

- **MUST** Limit Loader/BeforeLoad to reads or navigation decisions and allow preload replay. Execute RPC with server-verified Principals; expectedSubject only matches the session. Preserve trust boundaries for Path, Search, SSR output and private cache. [Routing contract](README.md)

## Operation transport boundaries

- **MUST** Server Functions (internal): serve internal UI and Loader calls to named Operations via RPC.
- **MUST** Server Routes (external): serve external systems and clients through named HTTP APIs; preserve methods, URLs and transport contracts. Verify identity and authorization per operation.
- **MUST** Map official inbound HTTP/RPC operations to named source Operations; validate inputs, trusted Principals, resource identity and legal Resource × Action. Validate legal combinations in shared public dispatch before entering use cases.
- **MUST** Reuse source contracts, use cases and authorization across transports for the same intent; preserve published methods, paths, status codes and compatible formats. Distinguish business operations from platform protocols.
- **MUST NOT** Implement business policies, transitions or parallel business logic in Routes, Loaders or Adapters, or let Tools pages define cross-context business contracts.
- **MUST** Verify official entry points, input rejection and source outcomes per [routing contracts](README.md) and the [Operation guide](../../docs/development/operations.md).

- **MUST** Use the existing Router splitting and intent-based loading; keep route configuration, loaders and preloads free of unrelated feature implementations. Preload is read-only, bounded by navigation intent, and never grants authority or starts hidden business subscriptions.
