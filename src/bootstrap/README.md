# Bootstrap

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Inject trusted principals, source use cases, Ports, and Adapters through named entry points. Reuse the same Scope within a transaction attempt.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Bootstrap Composition Root"]
    Root --> N1["operations · Named use cases and trusted Principal"]
    Root --> N2["dependencies · Adapter and Port composition"]
    Root --> N3["events · Named subscription wiring"]
    Root --> N4["bootstrap-public.server.ts · Public server entry point"]
```

Subpaths: [dependencies](dependencies/README.md#diagram-overview) · [events](events/README.md#diagram-overview) · [operations](operations/README.md#diagram-overview).

Wire according to actual use cases. Bootstrap is the sole server-side Composition Root, responsible for named operations, dependency injection, event subscriptions, and cross-domain transaction composition; it does not become a new owner of business facts. [Current Architecture](../../docs/development/architecture.md) · `AGENTS.md`

[bootstrap-public.server.ts](bootstrap-public.server.ts) exports `withPrincipal` and `Principal`. See [Operation Composition](operations/README.md) for named use cases, [Dependency Providers](dependencies/README.md) for transactions and Port wiring, and [Event Bus](events/bootstrap-repository-event-bus.server.ts) for Repository event wiring.

Group operations by Context, business module, or named cross-domain use case. Platform operation grouping, such as LINE, does not imply a new Context. Build wiring based on actual consumer needs, without prebuilding generic DI Containers, Service Locators, or new composition roots.

<a id="職責矩陣"></a>

## Responsibility Matrix

| Component                  | Ownership                                                                                      | Not Responsible For                                                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| bootstrap-public.server.ts | Shared Principal verification entry point and required types across entry points               | Huge repository-wide barrel, specific authorization policies                                |
| operations/                | Named operations, source use cases, and Port wiring                                            | Business invariants, new ownership of transport formats                                     |
| dependencies/              | Dependency providers, cross-domain transactions, and collaboration between data-owner Adapters | Single-domain persistence implementation, direct read/write of other Context collections    |
| events/                    | Subscription wiring for source events, assembled Handlers, and Event Bus                       | Defining business events, determining business effects, or implementing delivery mechanisms |

<a id="靜態依賴"></a>

## Static Dependencies

Verify against the [Cross-boundary Dependency Matrix](../../docs/development/architecture.md#跨邊界依賴矩陣), `AGENTS.md`, and [Architecture Check Guide](../../docs/development/verification/ast.md). Trace named operations called by transport entry points down to source use cases, Ports, transactions, and Adapters. Start at `events/` for post-commit event wiring.

<a id="內部構件分類"></a>

## Internal Component Classification

| Component                              | Placement                                                                                                                                             |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Operation composition                  | Owning use case under operations/; compose Actor, use case, and Ports                                                                                 |
| Dependency provider                    | Owning Context or cross-domain capability under dependencies/                                                                                         |
| Transaction composition                | dependencies/; create or pass shared transaction scope                                                                                                |
| Event subscription                     | events/; wire source events and consuming Handlers                                                                                                    |
| Principal boundary                     | [bootstrap-public.server.ts](bootstrap-public.server.ts) and [operations/account/principal.server.ts](operations/account/account-principal.server.ts) |
| Technical Adapter                      | Infrastructure                                                                                                                                        |
| Business Command, Query, Event Handler | Source Context Application                                                                                                                            |

Preserve existing named operations; do not create unnecessary factories or wrappers for individual dependencies. If an existing operation mixes transport, business decisions, and technical wiring, separate these responsibilities gradually while preserving existing contracts and production entry-point behavior.

<a id="程式安置決策樹"></a>

## Code Placement Decision Tree

Specific business rules and invariants belong to the source Context; platform SDKs, persistence, and delivery implementation belong to Infrastructure; HTTP/RPC transport mapping belongs to Routes.

What needs composition? (Event subscription registration) → events/; What needs composition? (Dependency provisioning or cross-domain transaction wiring) → dependencies/; What needs composition? (Named use case) → operations/; What needs composition? (Other) → Check existing Principal entry point or reassess responsibility.

First trace production entry points, source use cases, actual consumers, and data ownership. Only wiring responsibility belongs to Bootstrap; cross-domain invariants and business flow still belong to named source use cases.

<a id="公開入口"></a>

## Public Entry Points

| Entry Point                                                                              | Designated Consumers and Purpose                                                               |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| [bootstrap-public.server.ts](bootstrap-public.server.ts)                                 | Production server entry point; withPrincipal, Principal type                                   |
| Domain-specific bootstrap-public.server.ts under [operations/](operations/README.md)     | HTTP/RPC static reference. Worker and lazily loaded operations retain independent entry points |
| Named providers under dependencies/                                                      | Bootstrap internal composition and existing designated consumers                               |
| [events/repository-event-bus.server.ts](events/bootstrap-repository-event-bus.server.ts) | repositoryEventBus; Repository event wiring                                                    |

Before adding public operations, check the [Operation Inventory](../../docs/development/operations.md) and [Operation Contracts](../core/operation/README.md). Retain published Operation IDs, RPC IDs, HTTP paths, identity, and result formats. Do not expand the root barrel for import convenience.

[Management Wiring](operations/repository/repository/repository-repositories.server.ts) injects IAM Owner resolution and source storage capabilities. [Source Use Cases](../contexts/collaboration/application/repository-manage-repository.command.ts) distinguish lifecycle and descriptive field changes. Recheck source eligibility and version within the same transaction before commit. Project, Content, and Finance determine their own read/write eligibility and record validity; Routes owns RPC composition formats. [Named Operations](operations/README.md)

<a id="命名規範"></a>

## Naming Conventions

Use kebab-case directories and filenames; composition files follow existing .server.ts naming, functions camelCase, and types PascalCase. Retain source Context business terms, named operations, and dependency roles; do not use ambiguous generic service, manager, or helper as new entry points. Technical platform names are only used for actual platform wiring.

<a id="依賴生命週期與一致性管理"></a>

## Dependency Lifecycle and Consistency Management

| Responsibility        | Handling Principle                                                                                                   |
| --------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Principal             | Production entry points use existing verification mechanisms; system work uses named trusted execution contexts      |
| Use case dependencies | Inject public Ports by actual consumer, avoiding hidden global dependencies                                          |
| Transaction           | Share the transaction scope when strong consistency is required; each data-owner Adapter reads and writes separately |
| Event                 | Register source events and consumers; existing Bus and delivery records manage reliable delivery                     |
| External side effects | Do not perform irreversible operations in retriable Firestore transaction callbacks                                  |

- Production entry point → Bootstrap Operation: Verified identity or named system context and input
- Bootstrap Operation → Dependency Provider: Assemble required dependencies
- Dependency Provider → Bootstrap Operation: Inject Ports and applicable transaction scope
- Bootstrap Operation → Context A Application: Execute named use case
- Context A Application → Context B public capability: Use source capability through injected Port
- Context B public capability → Context A Application: Source result
- Context A Application → Bootstrap Operation: Business result
- Bootstrap Operation → Production entry point: Result

Runtime calls do not imply that A statically imports B's private use cases. Cross-domain transaction failures must roll back according to contract; event retries and unconfirmed external results follow actual delivery protocols. Bootstrap does not create a second business authorization, Session, or transaction model.

<a id="linewebhook-與背景工作接線"></a>

## LINE, Webhook, and Background Work Wiring

Repository writes and schedules share event wiring. [Schedule Entry Point](operations/repository-events/repository-events-retry-repository-events.server.ts) injects source work. Only start services after [Inbound Verification](../contexts/platform/adapters/inbound/http/maintenance.http.server.ts) passes. [Executor](../infrastructure/execution/execution-poll.server.ts) manages concurrency, exception propagation, and bounded draining. Firebase administrative operations retain environment isolation; Webhook, Worker, and scheduling select LINE capabilities through production entry points.

[Channel Adapter](../contexts/communication/README.md#adapter-entry-points) handles inbound protocols and response mapping; Infrastructure encapsulates SDKs. IAM provides identity and binding facts, while Repository and Resource determine their respective source eligibility. Retain separate Token Exchange and Firebase Session, and Webhook Route → Bootstrap → LINE signature-verification Adapter wiring; dispatch or persist inbound records only after successful signature verification. Immediate Reply, Push, and Service Message each follow existing protocols and retry policies, rather than applying one retry strategy to all external operations. Schedules and Workers must not bypass source use case business eligibility and data ownership. For specific changes, follow [Architecture](../../docs/development/architecture.md) and `../infrastructure/integrations/line/AGENTS.md`.

<a id="開發範例"></a>

## Development Examples

| Requirement                                                 | Placement                                                             |
| ----------------------------------------------------------- | --------------------------------------------------------------------- |
| Shared HTTP/RPC Principal                                   | bootstrap-public.server.ts                                            |
| Repository creation or transfer wiring                      | operations/repository/                                                |
| Account and IAM cross-domain transaction dependencies       | dependencies/account/, dependencies/iam/, by named owner              |
| IssueClosed subscription wiring                             | events/repository-event-bus.server.ts                                 |
| LINE Token Exchange                                         | operations/line-identity/; technical verification by LINE Integration |
| LINE Webhook wiring                                         | operations/line-messaging/                                            |
| Business invariants or single-domain Firestore reads/writes | Source Context or data-owner Adapter, not Bootstrap                   |

Examples locate existing directories and responsibilities; they do not claim all changes are complete.

<a id="驗收"></a>

## Verification

Verify success, rejection, and responses from named operations' production entry points. Transaction changes require isolated Emulator verification of commits, version races, and rollback. Event wiring separately verifies subscriber failure, retries, and recovery.

<a id="現行責任修正"></a>

## Current Responsibility Correction

Source data Adapters formerly under dependencies/*/firestore have moved to [Infrastructure Persistence](../infrastructure/persistence/README.md), preserving existing named provider wiring paths without changing published contracts or data models. Cross-owner capabilities of IAM, Repository (including Content and inbox), Project, and Resource are injected through explicit callbacks, continuing to use the original TransactionScope; Bootstrap must not access collections or documents directly. Repository Workflow read and retry orchestration belongs to source Application; IAM invitation commands also accept transaction Ports from Adapters through Application.

Phase 5.5 retains the source-owned transaction boundaries: Organization removal checks Project and Repository obligations in its original Unit of Work; Project writes share the existing owner-snapshot check; Budget, Disbursement and Points bind the same executor without constructing unused capabilities. Notification assignment, mention and collaboration consumers share one Thread persistence mapping, not one eligibility policy. The event bus retains per-attempt scope, cursor, acknowledgement and failure receipt; legacy ordered-tuple keys use the same persisted encoding. Named Ports remain where they distinguish actual consumers.

This correction addresses misplaced persistence and associated runtime wiring; it does not claim individual extraction of all operations/ business orchestration or existing policies inside Adapters is complete. Handle remaining responsibilities item by item using actual business invariants and acceptance in the [Domain Map Boundary Review](../contexts/domain-map.md#邊界複核).

Repository use cases determine deduplication, result records, and reply work for LINE group attendance. Content's conversation module owns attachment policies, summary periods, and confirmation tool actions; Project owns command decisions for direct to-dos; Repository owns notification selection after Issue closure. Bootstrap injects existing source Ports and transaction scopes, without redefining these decisions. See [Use Case Semantics Review](../../docs/development/verification/use-case-semantics.md) for named command dynamic acceptance and unresolved responsibilities.

<a id="共用交易執行入口"></a>

## Shared Transaction Execution Entry Point

Under current transaction governance, new transaction entry points compose [Core UnitOfWork](../core/transaction/transaction-unit-of-work.core.ts) and source Ports. A [Named Provider](dependencies/resource/resource-financial.server.ts) selects the Points Adapter, source [Application](../contexts/operations/application/resource-operate-points.command.ts) determines transaction scope and points policies, and [Firestore UnitOfWork](../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts) executes native transactions. Read-only entry points use `readFirestoreSnapshot` from the same executor. Rebind all dependencies on transaction retry. Bootstrap must not open SDK transactions directly or create Scopes itself.

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="責任與依賴"></a>

### Responsibilities and Dependencies

Entry point provides withPrincipal → Named operation; Dependency provider (injects source Ports) → Named operation; Dependency provider (injects transaction executor) → Named operation.

[Entry Point](bootstrap-public.server.ts) · [Named Operations](operations/README.md) · [Dependency Providers](dependencies/README.md)

[Cross-layer Dependencies](../../docs/development/architecture.md) · [Design Trade-offs](#spec-設計決策)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="使用需求"></a>

### Usage Requirements

When the same cross-domain operation is executed through different entry points, participants share trusted identity and consistent commit results. See [Layer Responsibilities](#architecture) for scope.

<a id="驗收案例"></a>

### Verification cases

Select applicable entry points using the [Acceptance Guide](../../docs/development/workflow/pnpm.md).

All portions of cross-domain operation pass → Required writes commit together and subscribers take over after commit; One source rejects → No partially successful writes or success events.

<a id="延伸驗證"></a>

### Extended Verification

Submit two operations concurrently under different principals and check their respective Principal and transaction scopes.

<a id="spec-設計決策"></a>

<a id="設計決策"></a>

### Design Decisions

Stateless Clients may be shared. Principal and TransactionScope are valid only for the current request or callback, preventing different users from sharing processing state.

<a id="spec-圖解"></a>

<a id="圖解"></a>

### Diagram guide

Bootstrap composes one source transaction: a trusted request enters the named use case, two source Ports independently check eligibility and state, and commit occurs within a shared consistency boundary.

<a id="施工順序"></a>

## Implementation sequence

<a id="變更時的建議順序"></a>

### Recommended Change Sequence

List reads/writes that must succeed together and source eligibility checks → Create scope with the same executor, inject source capabilities, and check post-commit event handoff; Create scope with the same executor, inject source capabilities, and check post-commit event handoff → Compare before-and-after results using acceptance cases; Compare before-and-after results using acceptance cases (uncovered conditions) → Record in checklist.

<a id="待核對"></a>

## Pending verification

<a id="後續變更時核對"></a>

### Checks for Subsequent Changes

- [ ] Submit two operations concurrently under different principals and check their respective Principal and transaction scopes.
- [ ] Use [Acceptance Cases](#spec) to record reproduction steps, actual results, and evidence locations for rejection by one source.
