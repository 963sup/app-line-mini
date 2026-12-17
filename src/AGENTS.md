# Source code decisions

## Dependency inversion and transaction governance

- **MUST** Define invariants before technology. Keep dependencies inward per [Core](core/AGENTS.md), [Contexts](contexts/AGENTS.md), [Bootstrap](bootstrap/AGENTS.md) and [current matrix](../docs/development/architecture.md). App composes interaction. See [source guide](README.md).
- **MUST** Use [Adapters](adapters/README.md) by direction. Migrate existing Routes and Infrastructure responsibilities with consumers, checks and inventory together. No parallel implementations.
- **MUST** Select one transaction executor per consistency boundary; strongly consistent cross-Context operations (reads and writes) share one opaque Core TransactionScope through source Ports, including authorization and necessary writes under competition.
- **MUST** Reuse Core's transaction protocol and shared Infrastructure executor for new/refactored entries; establish missing contracts with actual consumers and verification. Use readFirestoreSnapshot for read-only Firestore snapshots.
- **MUST NOT** Create per-Context transaction frameworks or open native Firestore transactions outside the shared executor.

## Business entity and resource definitions

### User

- **MUST** be an individual entity with an independent identity, capable of owning personal resources, participating in enterprises and organizations, and performing business operations in accordance with granted authorizations.

### Enterprise

- **MUST** be an enterprise entity with an independent identity, governance authority, and accountability, responsible for strategy formulation, policy governance, resource coordination, and coordination across its subordinate organizations.

### Enterprise Team

- **MUST** be a group of individuals belonging to an enterprise, formed according to governance responsibilities, professional capabilities, and collaboration requirements, and capable of participating in cross-organizational governance and collaboration through explicitly defined relationships.

### Organization

- **MUST** be an organizational entity that can exist independently or belong to an enterprise, with independent governance authority and accountability, responsible for personnel management, resource allocation, operational coordination, and business execution.

### Organization Team

- **MUST** be a group of individuals belonging to an organization, formed according to functions, tasks, and collaboration requirements, and participating in business operations through membership, team hierarchies, and authorization relationships.

### Relationship

- **MUST** define the semantics and rules governing ownership, affiliation, membership, collaboration, access, roles, permissions, invitations, assignments, and hierarchical relationships among business entities and resources, rather than constitute an independent vertical governance layer or data owner.

### Project

- **MUST** be an objective-oriented container with an independent identity, ownership, and lifecycle, providing cross-resource work inclusion, planning, coordination, tracking, and progress management without altering the original ownership of the included resources.

### Repository

- **MUST** be a business resource container with a stable identity, explicit ownership, and an independent lifecycle, providing boundaries for content containment, access governance, work collaboration, version control, operation execution, and historical traceability, while being capable of using resources without necessarily owning all resources it uses.

### Resource

- **MUST** represent operational inputs acquired, managed, allocated, and utilized by governance entities in accordance with their respective authority and responsibilities, encompassing human, financial, physical, and information resources, with requirements, availability, allocation commitments, actual utilization, and outcome evidence managed according to the characteristics of each resource type.

### Human

- **MUST** represent operational inputs centered on personnel capabilities, professional qualifications, time availability, and labor capacity, encompassing the management and recording of personnel rosters, competencies, scheduling, allocation, operational participation, leave, and working hours.

### Financial

- **MUST** represent operational inputs centered on funds, budgets, financial limits, and payment capacity, encompassing funding sources, budget management, available financial limits, allocation, expenditure, approval, expense reconciliation, transactions, settlement, and cost records.

### Physical

- **MUST** represent tangible operational inputs centered on equipment, tools, vehicles, materials, and spaces, encompassing asset registers, specifications, inventory, holding locations, custodial responsibilities, availability status, reservations, issuance, returns, transfers, consumption, inventory verification, maintenance, disposal, and lifecycle change records.

### Information

- **MUST** represent operational inputs centered on data, documents, knowledge, and evidence, encompassing collection, classification, cataloging, indexing, verification, access, versioning, referencing, publication, retention, withdrawal, and provenance tracking, while maintaining information accuracy, completeness, validity, and traceability.

## Source code decisions

- **MUST** Before capability, boundary or collaboration changes, trace journeys via [Domain Map](contexts/domain-map.md) and [index](contexts/README.md#領域文件閱讀索引). Resolve owners, Operation IDs and contracts before symbols. Read CONTEXT.md, language, models, Ports and callers. Update only affected evidence, facts, contracts, paths and status.
- **MUST NOT** Use events for effects requiring no deferral or substitute the map for source rules, named contracts or import allowlists.
- **SHOULD** Prefer named entry points.
- **MUST** Require actual consumers for shared components and one data path per query scope; handle identity changes, cancellation, replay and unconfirmed asynchronous outcomes.
- **MUST** Preserve original error diagnostics; disclose only permitted information across processes.
- **MUST NOT** Catch errors outside authorization, security, protocol, cleanup or recoverable-handling boundaries.
- **MUST** Verify affected consumers, public contracts and generated inventories when public symbols or Operation IDs change; preserve published commitments unless an authorized breaking change is verified.
- **MUST** Select applicable checks: dependency/contract changes use `pnpm check:architecture`, types use `pnpm typecheck`, browser reachability changes verify official build/bundle. [Checks](../docs/development/verification/ast.md)

## Product implementation

- **MUST** Evolve from the [current architecture](../docs/development/architecture.md#現行架構基準) and [source entry](contexts/README.md#從需求找到修改點); address reproducible issues and new invariants through source contracts and affected verification.
- **MUST** Preserve atomic operations, named contracts, explicit resources, composable workflows and shared infrastructure. Follow the [Operation contract](core/operation/README.md), Context rules, applicable [App rules](app/AGENTS.md) and [Infrastructure rules](infrastructure/AGENTS.md).
- **MUST NOT** Let generic tools, page categories, cross-context dispatch, transport or technical reuse shape domain models, or split joint-commit operations.
- **SHOULD** Prefer pinned native and existing capabilities by actual use case, consumer and runtime. [Models and technology](../docs/development/foundations/foundational-models.md)
- **MUST** Follow the [TanStack guide](../docs/development/stack/tanstack.md#原生資料流與生命週期) for TanStack changes. Prefer installed native capabilities and share equivalent reads within the same authorization scope.
- **MUST** For new or changed Repository reactive views, apply the [view rules](app/features/AGENTS.md#repository-demand-driven-views) across all paths, including server code.

## Code comments

- **MUST** Use [TSDoc](https://tsdoc.org/)-compliant `/** ... */` comments for new/changed public TypeScript APIs: purpose, usage contract and limits. [Style](../docs/development/standards/typescript.md#註釋與風格規範)
