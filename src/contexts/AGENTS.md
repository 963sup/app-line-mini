# contexts

- **MUST** Account owns accounts, Membership and direct Owners; IAM evaluates Role, Permission, Grant and Action eligibility. For new cross-context commands, verify target resources, eligibility and commit conditions at each end. [Unified governance](domain-map.md#統一治理模型)
- **MUST** Resolve resources within the [applicable governance scope](domain-map.md#resource-scope-與-business-capability); define each named operation's source eligibility and business policy. Reauthorize cross-scope queries through public source contracts.
- **MUST** Deny cross-resource relationships without an admitted source contract; resolve both endpoints by stable source identity and check applicable eligibility. Within a Context use its named source Operations; across Contexts use [named public contracts](README.md#具名跨域契約). Across Owners revalidate both scopes independently.
- **MUST NOT** Grant new permissions through events or search results.
- **MUST** Link source charters to module specifications and verification; maintain [named mappings](context-mapping.json) for new cross-context consumers and register collection ownership in source Context firestore-collections.json. Follow [transaction verification](../../tests/integration/AGENTS.md) for Context integration tests.
- **MUST** Select relevant charters, models or Ports from the [local development entry](README.md#從需求找到修改點). For new Domain Modules, consult the [current capability matrix](../../docs/development/architecture.md#領域模組的開發基線) by actual use case; reuse applicable public contracts and official entry points and verify affected invariants, authorization, transactions and contracts. Update indexes and data inventories for ownership or activation changes.
- **MUST NOT** Grant dependencies through candidate operations or empty collection inventories.
- **MUST** Follow the [active matrix](../../docs/development/architecture.md) for current wiring; complete applicable [change verification](../../docs/development/architecture.md#變更與驗收) before authority transfer.
- **MUST** Use named sources for Resource Relationships per the [Domain Map](domain-map.md#resource-relationship). Projections own derived outputs and reconstruction; sources own original facts, relationship writes and current disclosure eligibility.

## Operation and resource boundaries

- **MUST** Define Operations by a single business intent, source invariants and scope. Identify new contracts as `context.resource.action`; source Contexts own inputs, outputs and use cases. Preserve published IDs and compatibility protocols.
- **MAY** Share transport for existing named dispatch within one Context.
- **MUST** For new capabilities, locate resource, owner and Actor first; reuse IAM to evaluate action eligibility. Define applicable Actor, Resource, Action, Authorization, Policy, State and Event. Source Context decides policy, state and events; source use cases verify eligibility and legal transitions.
- **MUST** Compose cross-context capabilities through providers' named public contracts; preserve single fact ownership and joint-commit boundaries.
- **MUST NOT** Let generic cross-context `kind × action` management define domain models, import private cross-context implementations, duplicate source policies or break transaction invariants by splitting operations.
- **MUST** For new or changed operations, verify legal Resource × Action, contracts and official entry points, source authorization, post-rejection state and reread outcomes against the applicable [governance proof obligations](domain-map.md#治理適用與驗收). Record applicable lifecycle, concurrency and replay obligations in the source model and verification evidence in its Ports; record unresolved gaps with their source owner and verification target. See the [Operation contract](../core/operation/README.md).

## Source facts and independent consumers

- **MUST** Stage immutable source facts only for accepted business occurrences; schedule cross-context delivery only for named independent reactions. Record source-owned history without delivery when no independent reaction is required.
- **MUST** Commit the accepted source transition, its immutable event and required pending deliveries together; consumer failure cannot revoke the committed source fact.
- **MUST** Apply consumer effects and delivery acknowledgment in one consumer consistency boundary; preserve stable event identity, current source eligibility and replay semantics.

## Business and persistence separation

- **MUST** Domain decides legal transitions deterministically; Application coordinates named use cases and source Outbound Ports. The Application requiring external capabilities defines its Port, including required facts, ordering, cursors, atomic commit and replay semantics. Provider Contexts own their facts and public contracts; consumer Ports grant no access to provider private data.
- **MUST NOT** Import database SDKs, Infrastructure, Bootstrap or environment configuration directly into Domain, Application or business contracts; business rules cannot descend into technical Adapters.
- **MUST** Define each aggregate's consistency boundary. Required strongly consistent cross-Context reads/writes share one Core TransactionScope through source Ports; no independent transactions or replacement of atomicity with asynchronous compensation without an architecture decision.
- **MUST** Choose ledgers, projections, versions and idempotency from source invariants. Keep concrete data models in source Contexts; shared technology does not justify imposing them on other domains.
