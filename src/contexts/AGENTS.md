# contexts

- **MUST** Account owns accounts, Membership and direct Owners; IAM evaluates Role, Permission, Grant and Action eligibility. Verify both endpoints' scope, eligibility and commit conditions for cross-context commands. [Unified governance](domain-map.md#統一治理模型)
- **MUST** Resolve resources by [governance scope](domain-map.md#resource-scope-與-business-capability) and stable source identity; use named source Operations internally and [public contracts](README.md#具名跨域契約) across Contexts. Verify both relationship endpoints' eligibility; reauthorize cross-scope reads and both Owners independently.
- **MUST NOT** Admit cross-resource relationships without a source contract, grant permission through events/search, or grant dependencies from candidate operations or empty collection inventories.
- **MUST** Keep source links, module maps and collection ownership accurate. Register new direct consumers in [direct mappings](context-mapping.json). Update only affected entries when ownership or activation changes.
- **MUST** Locate applicable charters, models and Ports via the [local entry](README.md#從需求找到修改點); for new modules use the [capability baseline](../../docs/development/architecture.md#領域模組的開發基線) and actual use cases; reuse applicable public contracts and official entries. Verify affected invariants, authorization, transactions and contracts through existing official entries.
- **MUST** Apply [Context evolution decisions](domain-map.md#evolution演進決策) when adding, splitting or merging Contexts. Follow [active wiring](../../docs/development/architecture.md) and complete [handover verification](../../docs/development/architecture.md#變更與驗收) before transferring authority.
- **MUST** Use named sources for [Resource Relationships](domain-map.md#resource-relationship); projections own derived outputs/reconstruction, sources own facts, relationship writes and disclosure eligibility.

## Operation and resource boundaries

- **MUST** Define each Operation by one business intent, source invariants and scope; new IDs use `context.resource.action`. Source owns inputs, outputs and use case. Preserve published IDs and compatibility protocols across transfers. Resolve the current owner from the [source contract](README.md#從既有-operation-id-找來源).
- **MAY** Share transport for existing named dispatch within one Context.
- **MUST** Define applicable Actor, Resource, Action, Authorization, Policy, State and Event; locate resource, owner and Actor first; reuse IAM for eligibility; source Context decides policy, state and events, and source use cases verify eligibility and legal transitions.
- **MUST NOT** Let generic cross-context kind × action management shape models, import private cross-context implementations, duplicate source policies or split joint-commit invariants.
- **MUST** Verify new/changed operations against [governance proof obligations](domain-map.md#治理適用與驗收) and the [Operation contract](../core/operation/README.md): legal Resource × Action, official contracts/entry, source authorization, rejection state and reread. Keep lifecycle, concurrency and replay obligations in the source model. Link Ports to the verifying cases instead of copying run results. Follow [transaction verification](../../tests/integration/AGENTS.md).

## Source facts and independent consumers

- **MUST** Stage immutable facts only for accepted business occurrences; schedule delivery only for named independent reactions. Preserve source history without delivery when no reaction is required.
- **MUST** Atomically commit accepted transition, immutable event and required pending deliveries; consumer failure cannot revoke the source fact.
- **MUST** Commit consumer effects and acknowledgment together; preserve stable event identity, current source eligibility and replay.

## Business and persistence separation

- **MUST** Decide legal transitions deterministically in Domain; Application coordinates named use cases and defines required outbound Ports (facts, ordering, cursors, atomicity and replay). Provider owns source facts/public contracts; consumer Ports confer no private-data access.
- **MUST NOT** Import database SDKs, Infrastructure, Bootstrap or environment configuration into Domain, Application or business contracts; adapters cannot own business rules.
- **MUST** Define each aggregate's consistency boundary; strongly consistent cross-Context reads/writes share the Core TransactionScope through source Ports.
- **MUST NOT** Split required atomicity into independent transactions or asynchronous compensation without an architecture decision.
- **MUST** Derive ledgers, projections, versions and idempotency from source invariants; keep concrete data models source-owned, not imposed by technology reuse.
