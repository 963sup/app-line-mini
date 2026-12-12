# Platform Integrations

- **MUST** Place SDK Clients, protocol mappings and technical Adapters in their provider platform per the [platform capability matrix](README.md); obtain runtime configuration through environments.
- **MUST NOT** Treat SDK responses or platform identities directly as business facts, authorization or operation success, or expose provider types in public domain contracts.
- **MUST** Verify official protocols, actual consumers, runtime and failure semantics; distinguish local simulation success from real-platform verification.

## Native SDK and transaction execution

- **MUST** Encapsulate platform-specific Clients, native transactions, isolation settings, commit/rollback, provider retries and native scope lifecycle in corresponding Integrations. Expose Core technology-neutral Unit of Work/TransactionScope contracts; only applicable technical Adapters resolve native handles.
- **MUST** Create a separate valid scope for each native transaction callback, including retries; invalidate it on exit. Never reuse invalid scopes or mix databases/attempts. Preserve native error diagnostics; do not disguise failure as success.
- **MUST NOT** Own source business facts, policies or collection ownership in Integrations, or duplicate one platform's transaction executor per Context.
- **MUST** Prefer native transaction guarantees; verify isolation, rollback and retries against actual provider capabilities. Seek an explicit decision if native SDKs lack required guarantees; generic interfaces cannot pretend equivalence.
