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

- **MUST** Relationship owns pure Membership, Ownership, Collaboration, Access, Role, Permission, Affiliation, Invitation, Assignment and Hierarchy. Account writes accounts and rosters. IAM coordinates access and invitation redemption. Sources including Repository own resource facts and assignments. Check both endpoints at commit. [Unified governance](domain-map.md#統一治理模型)
- **MUST** Apply the [IAM consolidation target and boundaries](iam/CONTEXT.md#iam-收斂目標與責任邊界) when designing identity, account, governance relationships or access changes; preserve current ownership and admitted dependencies until each handover is verified.
- **MUST** Resolve resources by [governance scope](domain-map.md#resource-scope-與-business-capability) and stable source identity; use named source Operations internally and [public contracts](README.md#具名跨域契約) across Contexts. Verify both relationship endpoints' eligibility; reauthorize cross-scope reads and both Owners independently.
- **MUST NOT** Admit cross-resource relationships without a source contract, grant permission through events/search, or grant dependencies from candidate operations or empty collection inventories.
- **MUST** Keep source links, module maps and collection ownership accurate. Register new direct consumers in [direct mappings](context-mapping.json). Update only affected entries when ownership or activation changes.
- **MUST** Find charters, models and Ports via [local entry](README.md#從需求找到修改點). Apply the [module baseline](../../docs/development/architecture.md#領域模組的開發基線) to real use cases. Reuse public contracts and verify invariants, authorization, transactions and contracts via official entries.
- **MUST** Apply [Context evolution decisions](domain-map.md#evolution演進決策) when adding, splitting or merging Contexts. Follow [active wiring](../../docs/development/architecture.md) and complete [handover verification](../../docs/development/architecture.md#變更與驗收) before transferring authority.
- **MUST** Use named sources for [Resource Relationships](domain-map.md#resource-relationship); projections own derived outputs/reconstruction, sources own facts, relationship writes and disclosure eligibility.

## Operation and resource boundaries

- **MUST** Define each Operation by one business intent, source invariants and scope; new IDs use `context.resource.action`. Source owns inputs, outputs and use case. Preserve published IDs and compatibility protocols across transfers. Resolve the current owner from the [source contract](README.md#從既有-operation-id-找來源).
- **MAY** Share transport for existing named dispatch within one Context.
- **MUST** Define applicable Actor, Resource, Action, Authorization, Policy, State and Event; locate resource, owner and Actor first; reuse IAM for eligibility; source Context decides policy, state and events, and source use cases verify eligibility and legal transitions.
- **MUST NOT** Let generic cross-context kind × action management shape models, import private cross-context implementations, duplicate source policies or split joint-commit invariants. A channel, Bridge, Adapter, Port or Operation ID prefix does not establish a Context or Domain Module; apply the [hexagonal boundary](../../docs/development/architecture.md#bridgeinbound-port-與-outbound-port).
- **MUST** Verify changed or new Operations against [governance](domain-map.md#治理適用與驗收), [contracts](../core/operation/README.md) and [transactions](../../tests/integration/AGENTS.md). Test legal Resource × Action, official entry, source authorization, rejection and reread. Keep lifecycle, concurrency and replay in source models. Link Ports to cases instead of logs.

## Repository and Resource responsibilities

- **MUST** Route Repository.Action intents through named source operations. Map authorized results into Repository.Activity and aggregate only facts visible to the current viewer.
- **MUST NOT** Reimplement resource decisions in Repository or treat a request, projection or Workflow Run as proof of resource use.
- **MUST** Apply the [Resource rules](resource/AGENTS.md) to all four resource semantics and their cross-context consumers.

## Source facts and independent consumers

- **MUST** Stage immutable facts only for accepted business occurrences. Commit the transition, immutable event and required pending deliveries atomically. Schedule delivery only for named independent reactions. Preserve history even when no delivery is needed. Consumer failure cannot revoke the source fact.
- **MUST** Commit consumer effects and acknowledgment together; preserve stable event identity, current source eligibility and replay.
