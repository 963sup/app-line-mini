# Platform Integrations

- **MUST** On ingress authenticate as required, parse, map identity and intent, then invoke a named Inbound Port. On egress handle protocol delivery, deadlines and rate limits under consumer contracts. Source use cases decide recipient eligibility. Place SDK clients, wire codecs and provider status classification in their provider platform per the [platform capability matrix](README.md); obtain runtime configuration through environments.
- **MUST NOT** Treat SDK responses or platform identities directly as business facts, authorization or operation success, or expose provider types in public domain contracts.
- **MUST** Verify official protocols, actual consumers, runtime and failure semantics; distinguish local simulation success from real-platform verification.

- **MUST NOT** Duplicate consumer mapping in a provider client. Follow the [outbound boundary](../README.md#outbound-provider-boundary) for ownership of instructions, business schemas and failures.

## Native SDK and transaction execution

- **MUST** Encapsulate platform-specific Clients, native transactions, isolation settings, commit/rollback, provider retries and native scope lifecycle in corresponding Integrations. Expose Core technology-neutral Unit of Work/TransactionScope contracts; only applicable technical Adapters resolve native handles.
- **MUST** Create a separate valid scope for each native transaction callback, including retries; invalidate it on exit. Never reuse invalid scopes or mix databases/attempts. Preserve native error diagnostics; do not disguise failure as success.
- **MUST NOT** Own source business facts, policies or collection ownership in Integrations, or duplicate one platform's transaction executor per Context.
- **MUST** Prefer native transaction guarantees; verify isolation, rollback and retries against actual provider capabilities. Seek an explicit decision if native SDKs lack required guarantees; generic interfaces cannot pretend equivalence.

## Provider capability traceability

- **MUST** Derive each shared mechanism from an installed provider's actual protocol, failure semantics and named consumers. Update the existing capability inventory when a guarantee, entry, consumer or verification boundary changes.
- **MUST** Use the shared HTTP attempt boundary for raw server-side provider Fetch calls; provider SDKs retain native execution and provider-specific replay/acceptance semantics. Never turn a transport failure into a business rejection or a provider acknowledgment into delivery confirmation.

## Provider isolation

- **MUST** Place each provider under its registered directory. Share only its own transport, neutral HTTP and Core mechanisms, environment access and admitted delivery capabilities. Keep distinct browser and server entries when both runtimes exist.
- **MUST NOT** Import a sibling provider, source persistence or new Context contracts, including types and re-exports. Compose independent providers in Bootstrap. Follow the [existing edge inventory](../README.md#infrastructure-standard) for narrowly scoped compatibility.
- **MUST** Retire a compatibility edge with its final consumer. Verify provider refusal, incomplete or malformed data and unknown delivery separately from source rejection.
