# Infrastructure

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Technical mechanisms do not determine business eligibility; share the native transaction executor, and perform external side effects after commit.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Infrastructure · Technical Adapters"]
    Root --> N1["integrations · Firebase / LINE / Google Maps and other platforms"]
    Root --> N2["persistence · Source Port implementations"]
    Root --> N3["messaging · Reliable delivery"]
    Root --> N4["http · Transport mechanisms"]
    Root --> N5["execution · Process lifecycle"]
    Root --> N6["Public browser / server entry points"]
```

Provides cross-Context technical mechanisms and external Adapters. Contexts own business semantics and public Ports; Bootstrap selects mechanisms and injects dependencies.

<a id="firestore-公開入口"></a>

## Firestore Public Entry Points

Bootstrap imports [adminFirestore](integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts) and [Unit of Work and snapshots](integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts) directly; native transactions are opened only by the [Executor](integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts). App directly uses [Firebase Web Named Modules](integrations/firebase/client/firestore/). [Personal Achievements](../app/features/account/achievement/account-achievements.view.tsx) subscribe to personal collections; [Access Signals](../app/features/account/directory/account-access-signal.model.ts) only trigger reauthorization; [Repository Views](../../docs/design/repository/reactive-views/README.md) reread through named operations. Auth, read-only snapshots, and Workers are loaded on demand.

<a id="職責矩陣"></a>

## Responsibility Matrix

| Directory                                  | Ownership                                                                                     | Not Responsible For                                                      |
| ------------------------------------------ | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| [http](http/README.md)                     | Shared requests, responses, middleware, and external HTTP technology                          | Resource authorization, business operations, route declarations          |
| [persistence](persistence/README.md)       | Persistence Adapters grouped by Context, projections, and data operations inside transactions | Cross-domain data ownership and transaction composition                  |
| [messaging/event-bus](messaging/README.md) | Event records, pending deliveries, and delivery acknowledgment                                | Event business semantics and subscription business policies              |
| `messaging/command-bus`                    | Existing command coordination and lease renewal                                               | Command business decisions                                               |
| [integrations](integrations/README.md)     | Platform SDKs, protocols, credentials, and runtime isolation                                  | Cross-platform business orchestration                                    |
| [execution](execution/execution-poll.server.ts)      | Sequential polling, idle intervals, and draining current work after stopping                  | Work selection, scheduling policies, durable states, and retry decisions |

Reliable work must persist recoverable state; named schedules handle time baselines, overlap, missed windows, and retry conditions. Diagnostics record only necessary non-sensitive operations, durations, or correlation identifiers, excluding credentials, original private content, and high-cardinality personal data.

<a id="靜態依賴"></a>

<a id="infrastructure-standard"></a>

## Infrastructure standard

Start with the observable effect and its authorized owner. Trace the Context and public Port before choosing the implementation. Inside the Context, preserve aggregate identity, value units, legal transitions, invariants and the original atomic commit. Use the smallest existing mechanism that preserves success, rejection, replay and unknown outcomes. Add an abstraction only for a demonstrated second responsibility or real consumer.

| Owner | Allowed technical work | Required counterexample when affected |
| --- | --- | --- |
| HTTP | Bounded request or response, cancellation, neutral Core primitives | Redirect, over-limit body or timeout causes no hidden retry |
| Execution | Injected jobs, waits, cancellation and draining | Stop during a poll does not start another poll |
| Integrations | One provider's protocol, SDK, environment, HTTP, Core and shared delivery mechanics | Refusal, invalid input or unknown acceptance never authorizes a business write |
| Persistence | Source record mapping, current transaction scope, native database, Core, public contracts and configuration | Lost precondition or replay cannot leave a partial write |
| Messaging | Delivery identity, leases and acknowledgment with native storage and public contracts | Late acknowledgment after reassignment fails |
| Runtime imports | Use named definitions directly without aggregate entry files | Browser cannot reach credentials or server modules |

Persistence and messaging use only the Firebase Admin Firestore subtree for native storage. Execution uses runtime primitives and injected jobs, with no direct source-module imports.

**Compatibility inventory.** The configuration lists the exact edges. Firebase Admin reads only the Firebase emulator address helper. LINE message composition reads existing IAM and Resource public contracts. LINE inbox and outbox use event and delivery codecs, and notification sessions use the session type. Provider and storage maintainers remove each exception when that mapping moves to a consumer adapter or a neutral shared contract. Do not expand an exception to a directory. Graph checks restrict paths, not additional symbols on the same path. Review symbols and semantics separately.

### Select evidence by risk

- For changed external APIs, check Context7 against the installed version and compare current official docs. Record version mismatch and verify the installed declarations. [TanStack Oracles](../../docs/development/workflow/codex.md#tanstack-oracles) probes behavior against approved laws. It does not supply product policy or SDK documentation.
- For unclear dependencies use [Graphify](../../docs/development/tooling/graphify.md) to locate candidates. Confirm actual imports with the dependency graph and production callers. For symbols use [native TypeScript](../../docs/development/tooling/typescript-native-lsp.md) definitions, references and diagnostics. Use language service edits for renames and a version-compatible AST and checker for structural changes. Use the pinned compiler through pnpm typecheck. Watch mode gives feedback during iteration.
- Run pnpm check:dependencies for boundary changes. Verify contracts and types when affected. For behavior changes probe the actual entry in isolation with synthetic data and deliberately wrong observations. Use the existing Oracle campaign for maintained laws. Run Playwright for affected browser journeys, including rejection and reread. Capture screenshots for visible outcomes. A fixture cannot prove live provider delivery.

## Static Dependencies

Verify against the [Cross-boundary Dependency Matrix](../../docs/development/architecture.md#跨邊界依賴矩陣), `AGENTS.md`, and [Architecture Check Guide](../../docs/development/verification/ast.md). Trace from data owners' public Ports to Persistence Adapters and Bootstrap wiring. Platform consumers locate named entry points through the [Integration Capability Matrix](integrations/README.md#能力矩陣).

Do not create huge generic Adapters, Repository Base Classes, DI Containers, or Wrappers that forward every SDK method individually. Do not split directories when one component sufficiently expresses responsibility.

<a id="唯一判定原則"></a>

## Single Decision Principle

<a id="outbound-provider-boundary"></a>

### Outbound provider boundary

| Decision | Single owner | Example |
| --- | --- | --- |
| Who may act, on which evidence, at what budget and when to commit | Source Context | Reject stale binding, reserve daily spend, accept a candidate |
| How authorized business data becomes a task and how the result satisfies the consumer Port | adapters/out/integrations | Task instructions, business schema, candidate mapping, safe Port failure |
| How a provider encodes, executes and reports the task | infrastructure/integrations | Authentication, wire schema, deadlines, refusal, incomplete response, token usage and pricing |
| Which implementation is supplied | Bootstrap | Inject the named provider function into the outbound adapter |

When a provider changes, wire changes stay with Infrastructure. When the consumer changes its vocabulary, mapping changes stay with the outbound adapter. Only the source use case can authorize or adopt an outcome. A valid provider envelope can contain an invalid business result. Validate each at its own boundary. Never implement the same Port translation twice.

This table concerns outbound external services. Persistence, native transactions, reliable delivery and incoming events retain their own rules below. Existing mixed implementations are migration work, not templates for new code.


Determine placement by primary responsibility and ownership, not by SDK, filename, or caller. First exclude source business rules (Context), shared business protocols (Core), composition (Bootstrap), and transport entry points (Routes), then use the table below.

| Responsibility Intersection | Single Decision Principle                                                                                                                                                                                               |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| integrations / persistence  | Native SDKs, transaction execution, and platform protocols belong to integrations; data mapping, queries, and persistence for source Context Ports belong to persistence, even when dependent on a particular database. |
| integrations / messaging    | Platform-specific inbound handling, delivery, and acceptance evidence belong to integrations; platform-independent delivery coordination, lease renewal, and reliable delivery belong to messaging.                     |
| execution / messaging       | Process polling, stopping, and draining belong to execution; delivery leases, retries, and completion acknowledgment belong to messaging.                                                                               |
| infrastructure / bootstrap  | Technical mechanisms belong to infrastructure; composition of named use cases, dependencies, transactions, and work categories belongs to bootstrap.                                                                    |
| infrastructure / contexts   | External protocols and data-shape validation belong to infrastructure; source facts, business eligibility, policies, and invariants belong to contexts.                                                                 |
| http / integrations         | Shared single HTTP requests, deadlines, cancellation, and data limits belong to http; platform authentication, status interpretation, and safe retries belong to integrations.                                          |

Dependency direction: HTTP and execution do not depend on Provider, Persistence, or Messaging; Integrations does not depend on source Persistence Adapters. Messaging may use native transactions, and platform Adapters may use shared delivery mechanisms, but must not introduce module cycles. Trace named entry points to implementation and acceptance without new re-export layers.

<a id="公開入口"></a>

## Public Entry Points

[Named Entry Points](integrations/README.md#具名入口) separate Browser and Server; do not add other aggregate indexes or re-export private business implementations. Bootstrap injects Server Adapters, Feature is limited to public browser capabilities, and Routes follows the dependency matrix.

| Responsibility    | Named Entry Points and Wiring                                                                                                                                                                                                                                                                                                                                                         | Acceptance Path                                                                                                                                                                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| execution         | [Polling](execution/execution-poll.server.ts) → [LINE Worker Startup Entry](../bootstrap/operations/line-messaging/line-messaging-line-worker-entry.server.ts). Bootstrap manages processes and work categories.                                                                                                                                                                                               | [worker (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/worker.test.ts)                                                                                                                                                                         |
| http              | [Upstream Requests](http/request/http-upstream.server.ts) are used by platform Adapters, and [Private JSON Responses](http/response/http-private-json.server.ts) by HTTP handlers.                                                                                                                                                                                                              | [Tool Protocol and Cancellation (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/external-tools.test.ts)                                                                                                                                         |
| integrations      | [Platform Capability Matrix](integrations/README.md#能力矩陣) lists entry points and runtimes.                                                                                                                                                                                                                                                                                        | Platform contracts and simulated acceptance                                                                                                                                                                                                                                                                         |
| messaging         | [Lease Renewal](messaging/command-bus/command-bus-lease-heartbeat.server.ts) is used by the LINE command handler; [Repository Event Delivery](messaging/event-bus/repository/event-bus-repository-event-bus.server.ts) is wired by Bootstrap.                                                                                                                                                               | [worker (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/worker.test.ts) and [Event Retries (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/retry-repository-events.test.ts) |
| Diagnostics       | Current diagnostics remain in named operations. Shared logging or metrics entry points await concrete collectors and data contracts.                                                                                                                                                                                                                                                  | Accept by named operation                                                                                                                                                                                                                                                                                           |
| persistence       | [Firestore Transaction Scope](integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts) implements Core contracts; Bootstrap assembles source Adapters.                                                                                                                                                                                                                      | [Context Operations and Transactions (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts)                                                                                                                                |
| Scheduling        | [HTTP Entry Point](../routes/api/internal/retry-repository-events/route.ts) configures work only after [Schedule Verification](../adapters/in/http/http-maintenance.server.ts). [Single-round Execution](execution/execution-poll.server.ts) aggregates independent work, enqueues summaries, then sequentially fetches at most 20 deliveries. Each source determines retry eligibility and results. | [Event Retries (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/retry-repository-events.test.ts)                                                                                                                                                 |
| Format validation | HTTP and platform data shapes are validated with Valibot at respective boundaries, e.g., [CWA Forecast](integrations/cwa/cwa-forecast.server.ts). Shared technical conversion awaits concrete consumers.                                                                                                                                                                                  | [Tool Protocols (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/external-tools.test.ts)                                                                                                                                                         |

<a id="命名規範"></a>

## Naming Conventions

Use kebab-case directories and filenames based on specific mechanisms, platforms, resources, or Ports; PascalCase types and camelCase functions. Privileged modules use the existing .server.ts convention; browser use follows .browser.ts. File extensions cannot replace actual Import Protection and Bundle verification.

<a id="狀態與快取管理"></a>

## State and Cache Management

[Transactions and Delivery](messaging/README.md) · [Snapshots and Transaction Scope](persistence/README.md)

Source Contexts own business state, authorization, and data invariants. Persistence reads and writes according to contracts; technical caches, leases, and delivery records cannot grant authorization.

<a id="開發範例"></a>

## Development Examples

[Repository Event Bus](messaging/event-bus/repository/event-bus-repository-event-bus.server.ts) and [LINE Inbox](persistence/messaging/messaging-line-inbox.server.ts) deliver independently. [Lease Heartbeat](messaging/command-bus/command-bus-lease-heartbeat.server.ts) manages timing, sequential renewal, and stopping. [Transaction Scope](../core/transaction/transaction-scope.core.ts) is defined by Core. For new capabilities, first identify consumer Ports and retain existing SDKs.

<a id="驗收"></a>

## Verification

According to [Acceptance Cases](#spec-驗收案例), verify parsing, failure, and cancellation against each implemented Adapter Port. Persistence and delivery mechanism changes require isolated Emulator verification of versions, rollback, and retries. Check external protocols with platform simulators first, then accept platform behavior according to integration guides.

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="責任與依賴"></a>

### Responsibilities and Dependencies

- Browser capability (App): Use named subscriptions; Bootstrap (Server): Inject transaction and read capabilities; Firebase Web named modules (Firebase Web): Collection and signal subscriptions.
- Firebase Admin named entry (Server): Unit of Work and read-only snapshots; Firestore (database): Snapshots and atomic commits; runFirestoreTransaction (Firebase Admin): Sole native transaction entry point.
- Browser capability → Firebase Web named modules: Subscribe; Bootstrap → Firebase Admin named entry: Compose; Firebase Admin named entry → runFirestoreTransaction: Execute.
- Firebase Web named modules → Firestore: Listen; runFirestoreTransaction → Firestore: Transaction.

[Firestore handle](integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts) · [Transaction Executor](integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts) · [Browser Modules](integrations/firebase/client/firestore/)

[Cross-layer Dependencies](../../docs/development/architecture.md) · [Design Trade-offs](#spec-設計決策)

<a id="architecture-輪詢生命週期"></a>

<a id="輪詢生命週期"></a>

### Polling Lifecycle

[Bootstrap](../bootstrap/operations/line-messaging/line-messaging-line-worker-entry.server.ts) injects work and stop signals. The [Poller](execution/execution-poll.server.ts) only cancels idle timers; in-progress work must still complete or propagate errors to callers.

Initial → Check; Check → Stopped : Stop requested; Check → Polling : Active; Polling → Check : Work completed, recheck stop signal; Polling → Idle : No work and still active; Polling → Stopped : No work and stop requested; Idle → Stopped : Stop requested; Idle → Check : Idle timer elapsed; Polling → Failed : Poll throws; Failed → End; Stopped → End.

<a id="驗收規格"></a>

## Verification specification

<a id="使用需求"></a>

### Usage Requirements

When operations fail or updates arrive, users should determine results by rereading from the source to avoid repeated side effects. See [Layer Responsibilities](#architecture) for scope.

<a id="spec-驗收案例"></a>

<a id="驗收案例"></a>

### Verification cases

Select applicable entry points using the [Acceptance Guide](../../docs/development/workflow/pnpm.md).

- R1: Receive access signal after revocation → Reject after reauthorization; signals grant no permissions; R2: External write times out → Verifiable result available?; Verifiable result available? (Yes) → Confirm acceptance or rejection using provider evidence.
- Verifiable result available? (No) → Protocol permits safe replay?; Protocol permits safe replay? (No) → Remain unconfirmed, send still only once, await reconciliation; Protocol permits safe replay? (Yes) → Retry with original intent and identifier according to protocol → Verifiable result available?

<a id="延伸驗證"></a>

### Extended Verification

- When the [Transaction Executor](integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts) throws after enqueueing partial writes, rereads outside the transaction must match original values and existence record by record. Retries must not reuse the prior scope. See [Concurrency and Rollback (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/firebase-transaction-boundary.test.ts).
- The [Inbox](persistence/notification/firestore/notification-inbox.server.ts) paginates by fixed time but still filters according to current authorization. See [Inbox Acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/notification-inbox.test.ts).
- Failed [Event Delivery](messaging/README.md) retains pending work, and diagnostics must not leak exception contents. See [Achievement Retries (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/issue-achievement.test.ts).
- [Polling](#architecture-輪詢生命週期) interrupts idle waiting when stopped; work failures must propagate. See [Worker (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/worker.test.ts).
- For [HTTP](http/README.md#provider-http) rejection, cancellation, and read limits, see [External Tools (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/external-tools.test.ts). [Telegram](integrations/telegram/README.md) verifies the secret before reading and retains claims while unconfirmed. See [Protocol (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/telegram.test.ts) and [Receipts (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/telegram-receipts.test.ts).
- Check entry points against [Static Dependencies (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/architecture/architecture.ts) and [Platform Boundaries (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/provider-boundaries.test.ts), then run [Browser Output Checks (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/client-bundle.ts) after building to verify actual artifacts.

<a id="spec-設計決策"></a>

<a id="設計決策"></a>

### Design Decisions

Access signals may arrive after revocation. Repository Views first reauthorize, then reread through named operations.
