# contexts

## Business and persistence separation

- **MUST** Keep language, scope exclusions, upstream contracts, published operations/events and invariant evidence in charters and maps. Hide aggregates and storage. Distinguish domain and integration events.
- **MUST** Domain protects invariants and legal transitions through aggregate roots, value objects and pure policies as needed. Keep external I/O out.
- **MUST** Application implements named use cases, coordinates current source authorization, idempotency and transaction boundaries and delegates transitions to Domain.
- **MUST** Inbound Ports define intent, trusted actor requirements, input, result and failures. Keep signatures, payload parsing and platform intent mapping in driving Adapters.
- **MUST** Consumers define minimal replaceable Outbound Ports for facts, ordering, cursors, atomicity and replay. Reuse repository contracts. Providers retain authority and private data.
- **MUST NOT** Expose transport types, SDKs, native handles, Adapters, Bootstrap or environment configuration in Domain, Application or business contracts. Domain cannot depend on Application.
- **MUST** Define each aggregate's consistency boundary. Apply the shared-scope rule in `src/AGENTS.md` to strongly consistent cross-Context reads and writes regardless of edit location.
- **MUST NOT** Split required atomicity into independent transactions or asynchronous compensation without an architecture decision.
- **MUST** Derive ledgers, projections, versions and idempotency from source invariants; keep concrete data models source-owned, not imposed by technology reuse.

## Context ownership

- **MUST** Follow the [four ownership boundaries](domain-map.md#bounded-contexts界限上下文) and [unified governance](domain-map.md#統一治理模型). Recheck both endpoints at commit. Preserve existing transport names without creating new owners.
- **MUST** Respect [IAM boundaries](iam/CONTEXT.md#iam-收斂目標與責任邊界). Preserve module-specific invariants, data keys and source permissions across internal changes.
- **MUST** Resolve resources by [governance scope](domain-map.md#resource-scope-與-business-capability) and stable source identity; use named source Operations internally and [public contracts](README.md#具名跨域契約) across Contexts. Verify both relationship endpoints' eligibility; reauthorize cross-scope reads and both Owners independently.
- **MUST NOT** Admit cross-resource relationships without a source contract, grant permission through events/search, or grant dependencies from candidate operations or empty collection inventories.
- **MUST** Keep source links, module maps and collection ownership accurate. Register new direct consumers in [direct mappings](context-mapping.json). Update only affected entries when ownership or activation changes.
- **MUST** Locate the owner, charter, model and Ports through the [Context index](README.md#從需求找到修改點). Follow its README to the affected modules and apply the [module baseline](../../docs/development/architecture.md#領域模組的開發基線).
- **MUST** Read each affected module’s instructions and README cases even for external consumers or implementations outside the module directory. Reuse public contracts and follow the [acceptance flow](README.md#變更與驗收流程) to verify invariants, authorization, transactions and contracts at official entry points.
- **MUST** Apply [Context evolution decisions](domain-map.md#evolution演進決策) when adding, splitting or merging Contexts. Follow [active wiring](../../docs/development/architecture.md) and complete [handover verification](../../docs/development/architecture.md#變更與驗收) before transferring authority.
- **MUST** Use named sources for [Resource Relationships](domain-map.md#resource-relationship); projections own derived outputs/reconstruction, sources own facts, relationship writes and disclosure eligibility.

## Operation and resource boundaries

- **MUST** Apply [operation and resource constraints](../../docs/development/operations/development.md#operation-and-resource-boundaries) to named operations and their consumers regardless of edit location.

## Repository and Resource responsibilities

- **MUST** Apply [Repository collaboration rules](repository/AGENTS.md) to Action, Activity and their source consumers.
- **MUST** Apply the [Resource rules](resource/AGENTS.md) to all four resource semantics and their cross-context consumers.

## Source facts and independent consumers

- **MUST** Stage immutable facts only for accepted business occurrences. Commit the transition, immutable event and required pending deliveries atomically. Schedule delivery only for named independent reactions. Preserve history even when no delivery is needed. Consumer failure cannot revoke the source fact.
- **MUST** Commit consumer effects and acknowledgment together; preserve stable event identity, current source eligibility and replay.
