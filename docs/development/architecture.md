<a id="tanstack-start-架構"></a>

# TanStack Start architecture

**Establish who owns each fact before deciding dependency direction.** For reads, identify who determines visibility. For writes, list the outcomes that must hold together. Find the entry point in the [dependency overview](#整體依賴圖), check imports against the [cross-boundary dependency matrix](#跨邊界依賴矩陣), then verify the results against the [execution flows](#執行流程).

<a id="現行架構基準"></a>

## Current architecture baseline

The system is a modular monolith. DDD defines Contexts by business language and invariants. Ports and Adapters separate business decisions from technical implementations. CQRS distinguishes queries from commands. Thin Core contains only pure protocols with established shared semantics and consumers. These choices require neither separate services or databases nor a directory structure for every use case.

| Decision                  | Criteria                                                                                 | Minimal implementation                                                                                                 |
| ------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Who owns the fact?        | Who decides state transitions, versions, and disclosure eligibility?                     | Maintain rules in the source Context. Lists, search, insights, and caches hold only derived results.                   |
| What counts as success?   | Which changes are inseparable, and which effects can wait?                               | Commit inseparable changes in one transaction. Register pending deliveries only when independent reactions are needed. |
| Who needs the capability? | What inputs, results, and failure semantics does the consumer need?                      | Look for an existing named operation first. When isolating I/O or another source, have the consumer define a Port.     |
| Where can it run?         | Where can the system verify identities, obtain credentials, and access data?             | Authorize on the server. Give the browser only authorized results and public settings.                                 |
| How can we prove it?      | What observable outcomes follow from invalid imports, revocation, races, and redelivery? | Check structure against the dependency graph. Verify rejection, commit, and reread through production entry points.    |

<a id="治理作用域與業務能力"></a>

### Governance scope and business capabilities

[Governance scope](../../src/contexts/domain-map.md#resource-scope-與-business-capability) identifies resources and ownership. [Source charters](../../src/contexts/README.md#領域文件閱讀索引) define business semantics and delivery scope. Account owns accounts, memberships, and direct Owners. Relationship provides pure models for relationships, roles, and permissions. IAM coordinates eligibility decisions and invitation redemption. The source Context then determines permitted transitions or disclosures using current resources and policies. Check both ends of cross-resource relationships separately.

For example, a Project Item represents inclusion and a Repository Issue represents work. Converting a draft preserves the Item ID. Issue creation and the inclusion update must succeed together. Each side maintains its own rules and coordinates through the same transaction. [Conversion contract](../../src/contexts/collaboration/contracts/project-item-convert-draft-issue.contract.ts) · [Transaction example](#共同交易)

<a id="靜態依賴"></a>

## Static dependencies

<a id="整體依賴圖"></a>

### Dependency overview

**Arrows point from importers to imported modules.** The following views form one graph. Each production module belongs to exactly one node. Each direct import relationship between groups appears once, including type imports and re-exports. Identically named nodes represent the same modules across views. See the [complete import inventory](#變更與驗收) for imports within nodes and per-file evidence.

The [architecture checks (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/architecture/context-boundaries.ts) compared code with the overall graph, the modules selected for the conversion example, and direct imports for each Context separately. When the first direct import appears between two groups or the last disappears, update the graph and code together. Groups describe actual dependencies only. The [cross-boundary dependency matrix](#跨邊界依賴矩陣) and [source rules](../../src/README.md) determine which imports are allowed.

**Framework and UI composition**

The framework mounts entry points and the route tree. Pages and Layouts arrange screens, Widgets combine interactions, Workflows coordinate steps, and Features provide operations.

<a id="diagram-01"></a>

```mermaid
flowchart TD
  Entry["Framework entry points · start and server"]
  Router["Router"] --> Tree["Framework-generated route tree"]
  Router --> Presentation["App · Feedback and i18n"]
  Tree --> Root["Shared root route"]
  Tree --> App["App · Page and Layout"]
  Tree --> HTTP["HTTP · routes/api"]
  Root --> App
  App --> Widget["App · Widget"]
  App --> Flow["App · Workflow"]
  App --> Feature["App · Feature"]
  Widget --> Flow
  Widget --> Feature
  Flow --> Feature
  Flow --> Query["App · Query"]
  Feature --> Query
```

**Shared UI contracts and presentation**

Each composition layer can access the client contracts it needs. Features use browser capabilities, platform formats, and remote calls as required by each operation, as shown in the next view.

<a id="diagram-02"></a>

```mermaid
flowchart TD
  App["App · Page and Layout"] --> CT["Contexts<br/>Other public contracts"]
  Widget["App · Widget"] --> CT
  Flow["App · Workflow"] --> CT
  Feature["App · Feature"] --> CT
  App --> Presentation["App · Feedback and i18n"]
  Widget --> Presentation
  Flow --> Presentation
  Feature --> Presentation
  App --> UI["shadcn · UI primitives"]
  Widget --> UI
  Flow --> UI
  Feature --> UI
  Presentation --> UI
```

**Client and transport entry points**

Two parent routes query RPC directly. HTTP and RPC validate inputs and outputs against named operation contracts and obtain use cases through the composition root.

<a id="diagram-03"></a>

```mermaid
flowchart TD
  App["App · Page and Layout"] --> RPC["RPC · routes/functions"]
  Feature["App · Feature"] --> RPC
  Feature --> Browser["Infrastructure<br/>Browser Adapter"]
  Feature --> Platform["Infrastructure<br/>Platform integrations"]
  HTTP["HTTP · routes/api"] --> Boot["Bootstrap<br/>Composition root"]
  HTTP --> CT["Contexts<br/>Other public contracts"]
  HTTP --> Core["Core · Pure protocols"]
  HTTP --> Transport["Infrastructure<br/>HTTP mechanisms"]
  RPC --> Boot
  RPC --> CT
  RPC --> Core
  RPC --> Transport
  RPC -->|Rich Menu validation| Platform
```

**Server wiring and data access**

The composition root selects implementations. Source use cases coordinate named operations. Server Adapters depend on public Ports and data contracts. Within a transaction, persistence can apply pure rules published by the source to the latest facts. Transport utilities read size-limited requests and handle upstream responses.

<a id="diagram-04"></a>

```mermaid
flowchart TD
  Boot["Bootstrap<br/>Composition root"] --> Use["Contexts · Public use cases"]
  Boot --> CT["Contexts<br/>Other public contracts"]
  Boot --> Inbound["Adapters · Inbound"]
  Boot --> Outbound["Adapters · Outbound"]
  Inbound --> CT
  Outbound --> CT
  Inbound --> Core["Core · Pure protocols"]
  Boot --> Server["Infrastructure<br/>Server Adapters"]
  Boot --> Transport["Infrastructure<br/>HTTP mechanisms"]
  Boot --> Core["Core · Pure protocols"]
  Boot --> Env["Environments · Settings"]
  Server --> CT
  Server --> Transport
  Server --> Core
  Server --> Env
  Transport --> Core
```

**Domain rules and use cases**

Public use cases appear separately from other contracts. Use cases and Ports reference registered contracts. When a node groups multiple modules, check bidirectional arrows at the file level for cycles.

<a id="diagram-05"></a>

```mermaid
flowchart TD
  Use["Contexts · Public use cases"] --> Cases["Application · Use cases and services"]
  Use --> Ports["Application · Port"]
  Use --> Domain["Domain · Source rules"]
  Use --> CT["Contexts<br/>Other public contracts"]
  Cases --> Ports
  Cases --> Domain
  Cases --> CT
  Cases --> Core["Core · Pure protocols"]
  Ports --> Domain
  Ports --> CT
  Ports --> Core
  CT --> Ports
  CT --> Domain
  CT --> Core
  Domain --> Core
```

**Platform integrations and runtimes**

Formats, settings, and re-exports live in separate files in the integration directory. Browsers and servers may load only the subset compatible with their runtime.

<a id="diagram-06"></a>

```mermaid
flowchart TD
  Boot["Bootstrap<br/>Composition root"] --> Platform["Infrastructure<br/>Platform integrations"]
  Server["Infrastructure<br/>Server Adapters"] --> Platform
  Browser["Infrastructure<br/>Browser Adapter"] --> Platform
  Browser --> Core["Core · Pure protocols"]
  Browser -->|Public values only| Env["Environments · Settings"]
  Platform -->|Browser re-exports| Browser
  Platform --> CT["Contexts<br/>Other public contracts"]
  Platform --> Core
  Platform --> Env
```

- **Nodes and runtimes** — The framework mounts Start and Server. The graph excludes external packages and generated locale files. The platform integration node includes integration modules whose names do not end in `.browser.ts` or `.server.ts`, such as LINE sharing and Rich Menu formats. Neither filenames nor grouping establish browser compatibility. Architecture checks trace runtime imports separately from browser entry points and server modules, prohibiting indirect loading of the other runtime’s implementation through shared modules. Browser tracing stops at framework-transformed RPC entry points.
- **URLs and code** — `app/pages` and `app/layouts` declare page routes. The route tree mounts the shared root, pages, layouts, and HTTP routes. The framework converts RPC into remote calls outside the page route tree.
- **Screens and operations** — Widgets compose screens and Workflows coordinate steps across capabilities. Both access sources through Features. For example, for a process template, a Feature submits a file, RPC validates the upload, Bootstrap binds the principal and recognition service, Resource coordinates file extraction, and a technical Adapter validates the candidate format. Recognition never writes to the personal template library.
- **Imports and requests** — A Feature may import a named Server Function or send requests under a published HTTP contract. For example, the [announcement operation](../../src/app/features/content/announcement/content-operate-announcement.model.ts) imports input and output contracts and calls the URL with `fetch` without importing the HTTP Handler.
- **Contracts and implementations** — Bootstrap sees both use cases and Adapters and wires them together. A use case can invoke an injected Adapter at runtime while its source code depends only on the required Port. The overview separates use case entry points and groups the remaining public contracts.

<a id="閱讀方式與規範效力"></a>

### Interpreting and applying the rules

This section defines dependency boundaries. [Dependency rules](../../.dependency-cruiser.mjs) check resolved paths. [Architecture checks (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/architecture/architecture.ts) also covered source syntax, cross-Context registration, runtimes, and loading restrictions. New imports must satisfy the matrix, local rules, and public source contracts. Existing references document implementation and cannot expand permissions.

| Question                             | Evidence to inspect                                                                                                        | Common pitfalls                                                                                                                                  |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| What does the source code depend on? | Static imports, type imports, re-exports, and resolvable dynamic imports                                                   | `import type` emits no runtime code but still creates a contract dependency.                                                                     |
| What loads at startup?               | Trace static runtime dependencies from the specified entry point, then inspect the production bundle and network requests. | Dynamic imports can defer loading but must respect layering. RPC tracing stops at the transport boundary before reaching server implementations. |
| Who calls whom, and who commits?     | Named wiring, transactions, subscriptions, and [behavior tests](#變更與驗收)                                               | Cross-Context calls can go through Ports. Events can travel in the opposite direction to type imports.                                           |

<a id="權責與驗收"></a>

### Responsibilities and verification

The [four-Context decision](../architecture/adr/0001-context-boundaries.md) defines ownership. The [overview](#整體依賴圖) and [direct import graph](#context-內部構件與跨域協作) describe the current implementation, which architecture checks compare against source code. The [allowlist matrix](#跨邊界依賴矩陣) and [dependency-cruiser](../../.dependency-cruiser.mjs) constrain dependency direction. Private module, entry point, and cycle checks also apply within a layer. An allowed but unused direction does not justify a new dependency.

| Source and capabilities                                                                              | Aggregates and atomic commits                                                                                                             | Consumers and rejection conditions                                                                                                                 | Authoritative data and implementation                                                                                                              |
| ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| [IAM](../../src/contexts/governance/iam/ports.md) accounts, relationships, eligibility                          | Account rosters, direct Owners, and versions. Invitation redemption and authorization take effect together.                               | The other three Contexts recheck current eligibility and reject account mismatches and revoked identities.                                         | [Collections](../../src/contexts/governance/iam/firestore-collections.json) · [Persistence](../../src/infrastructure/persistence/iam/firestore)               |
| [Repository](../../src/contexts/collaboration/repository/ports.md) collaboration and announcements                 | Repositories and Issues have separate lifecycles. Commit source changes and required pending events together.                             | Project rereads visible Issues. Receipt and redelivery depend on current read access, version, and withdrawal status.                              | [Collections](../../src/contexts/collaboration/repository/firestore-collections.json) · [Persistence](../../src/infrastructure/persistence/repository/firestore) |
| [Project](../../src/contexts/collaboration/project/ports.md) planning and inclusion                                | Project manages fields and Item manages values. Conversion commits the link, Issue, and Item together.                                    | Reads must check the source. Removing an inclusion preserves the source. Concurrent conversions create only one Issue.                             | [Collections](../../src/contexts/collaboration/project/firestore-collections.json) · [Persistence](../../src/infrastructure/persistence/project/firestore)       |
| [Resource](../../src/contexts/operations/resource/ports.md) Human, Financial, Physical, Information, Intangible | Separate participation, budget ledgers, inventory, pinned revisions and conversation evidence. Equipment reservation remains a candidate. | Recheck binding and evidence version before using conversation results. Expenses and receipts roll back together. References grant no read access. | [Collections](../../src/contexts/operations/resource/firestore-collections.json) · [Persistence](../../src/infrastructure/persistence/resource/firestore)     |

**Execution and data flow** — LINE, Telegram, or a browser sends protocol data. An Inbound Adapter verifies signatures, parses and maps identity evidence, and invokes Application through a wired Inbound Port. Domain determines valid transitions from source facts. Application calls the consumer’s Outbound Port, whose technical implementation returns facts or results. Imports point from implementations to contracts. Returning data grants no reverse import rights. Check production entry points separately to determine whether a channel is enabled.

**Failure and revocation** — Before committing, the source rechecks the Principal, authorization, and version. Conflict retries obtain a fresh Scope. Rejection produces no success side effects. Required pending work commits with the source, and external calls occur only after commit. For unknown outcomes, check receipts and idempotency keys first. Recheck current eligibility before redelivery. The UI invalidates and rereads data by Viewer. Queries never carry forward old permissions.

**Evaluation** — [Architecture tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/architecture/README.md) covered imports, technical leakage, rule chains, diagrams, and documentation. [Integration tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/README.md) covered authorization, races, rollback, and redelivery through production entry points. Reviewers trace who defines rejection, who writes, who can replay, and what a reread returns after a write. Record discrepancies that static checks cannot establish in [migration gaps](refactoring.md#尚未完成).

<a id="跨邊界依賴矩陣"></a>

### Cross-boundary dependency matrix

Paths below are relative to `src/`. Identify allowed targets by importer location, then check the [public contracts](#context-公開契約與依賴反轉) and [presentation rules](#職責與驗收矩陣). Private modules may compose within the same responsibility. Cross-boundary access is limited to the named purposes listed here. Do not add unlisted directions. [Runtime restrictions](#外部-sdk-套件) also apply to external packages.

| Importer                                                         | Allowed public interfaces                                                                                                                                                                                        | Boundary                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Framework entry points](../../src/README.md) and generated tree | `router.tsx` uses the route tree and error presentation, `start.ts` connects request middleware, and `server.ts` connects the server and locales. The generated tree imports root, page, layout, and API routes. | Handwritten modules must remain acyclic. Type augmentations for Router and Start in the generated tree follow existing narrow exceptions.                                                                                                     |
| [Shared root](../../src/routes/__root.tsx)                       | Named Pages, Layouts, Features, shadcn, styles, locales, and client contracts                                                                                                                                    | Wire only the framework shell. Leave transport handling elsewhere.                                                                                                                                                                            |
| [App](../../src/app/README.md)                                   | Compose screens under the [UI responsibility matrix](#職責與驗收矩陣). Features may use client contracts, named RPCs, adopted browser-safe transport contracts, and Browser Adapters.                            | Never import `routes/api`, Bootstrap, privileged settings, or server implementations. Parent route Loader exceptions cover only specified queries.                                                                                            |
| [RPC and HTTP](../../src/routes/README.md)                       | Bootstrap identity entry points and named operations, source operation contracts, necessary client mappings, Core, HTTP mechanisms, and named settings or platform interfaces required by transport              | Validate, map, invoke named operations, and respond. Bootstrap connects model services. Transport must never directly import the OpenAI Adapter, depend on App, or define business policies through transport branches.                       |
| [Bootstrap](../../src/bootstrap/README.md)                       | Public Context use cases, Ports, Adapters, Infrastructure server entry points, Core, and named settings                                                                                                          | Inject only source capabilities and the current Scope. Never run Domain directly, dispatch business outcomes, or unwrap transactions in callbacks.                                                                                            |
| [Contexts](../../src/contexts/README.md)                         | Local Context components, Core, and individually registered public contracts from other Contexts                                                                                                                 | No reverse dependencies on App, Routes, Bootstrap, Infrastructure, environments, frameworks, or platform SDKs.                                                                                                                                |
| [Adapters](../../src/adapters/README.md)                         | Modules in the same direction, Core, and permitted public Context contracts. Routes may use in. Bootstrap may compose both sides.                                                                                | Never cross directions or depend directly on source use case implementations, Infrastructure, or platform SDKs. Inbound modules cannot reference persistence contracts. Retain existing platform entry points until each capability migrates. |
| [Infrastructure](../../src/infrastructure/README.md)             | Public Context Ports, data and event contracts, Core, the corresponding environment, and required technical modules                                                                                              | The runner manages the transaction lifecycle and persistence Adapters unwrap transactions. Never import source use case entry points, Bootstrap, Routes, or App, or make decisions for the source.                                            |
| [Core](../../src/core/README.md)                                 | Pure protocols within this layer. The only external dependency allowed is pure Valibot validation in `resource/input.ts`.                                                                                        | No business models, platform I/O, environment reads, or shared mutable state.                                                                                                                                                                 |
| [Environments](../../src/environments/README.md)                 | This layer and required configuration tools. Separate public values, shared parsing, and required server values.                                                                                                 | Never create SDK Clients or run business operations.                                                                                                                                                                                          |
| [shadcn](../../src/shadcn/README.md)                             | This layer and required UI packages                                                                                                                                                                              | No dependencies on App, routes, Contexts, platform SDKs, or business copy.                                                                                                                                                                    |

Transport uses [`bootstrap/index.server.ts`](../../src/bootstrap/bootstrap-public.server.ts) to obtain `withPrincipal` and required types. Static operation imports use [`bootstrap/operations/<group>/index.server.ts`](../../src/bootstrap/operations/README.md), and each entry point re-exports only its group’s capabilities. Keep named lazy loading for Session, Token, and menu rendering. Relocations must preserve public identifiers, URLs, methods, and response contracts.

<a id="context-公開契約與依賴反轉"></a>

### Public Context contracts and dependency inversion

**Consumers define requirements, sources define facts, Adapters implement requirements, and Bootstrap selects implementations.** Public entry points expose only what actual consumers need. Avoid global re-exports. No Context needs to provide every entry point.

| `contexts/<subdomain>/contracts/` | Contents                                                                                                          | Consumers and restrictions                                                                                                                            |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<module>-client.api.ts`                     | Browser-safe types, schemas, and pure models                                                                      | App and necessary transport mappings. Exclude privileged code.                                                                                        |
| `*.contract.ts`                   | Operation ID, input and output schemas, validation requirements, and applicable HTTP metadata for a single intent | RPC and HTTP Inbound Adapters. Existing Features and Bootstrap use only required transport types or schemas.                                          |
| `<module>-application.api.ts`                | Named use cases in this Context and types needed for composition                                                  | Bootstrap. No direct access from Adapters or browsers.                                                                                                |
| `<module>-persistence.api.ts`                | Ports, data protocols, and necessary pure invariants                                                              | Data Adapters and Bootstrap. Never import Adapters back into this contract.                                                                           |
| `<module>-public.api.ts`                      | Cross-Context types, pure policies, and integration events                                                        | Registered peer Contexts. Bootstrap and Infrastructure access required pure contracts for named wiring. App and Routes never import this entry point. |

Use the [handover register](../../src/contexts/responsibility-transfer.md) to distinguish collection stewardship from legacy Adapter locations.

Other contract files support internal contract composition. External modules use the entry points above. For example, Repository exports check-in and check-out types through `index.ts`.

<a id="bridgeinbound-port-與-outbound-port"></a>

#### Bridges, Inbound Ports, and Outbound Ports

DDD separates Contexts by business semantics, unique ownership of facts, lifecycles, and invariants. Ports and Adapters separate the inside from the outside through control flow, static dependency inversion, and trust boundaries. A Bridge connects components without adding a domain layer. A command name, LINE group, external channel, Operation ID prefix, route, or Adapter alone cannot justify a new Context or Domain Module.

| Boundary                                   | Responsibilities                                                                                                                                                     | Excluded responsibilities                                                                                                                                  |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inbound Adapter                            | Verify signatures, decode, map protocol inputs and outputs, derive named intent from verified evidence, and invoke the Inbound Port                                  | Source authorization, business transitions, and source data writes                                                                                         |
| Inbound Port (named Operation or Use Case) | The source defines accepted intent, principal, inputs, outputs, rejection, and consistency. Reuse public use cases and contracts.                                    | Never expose Request, Webhook, reply token, SDK, DB, or Transaction. Avoid duplicating the same intent for a new channel.                                  |
| Domain / Application                       | Domain decides invariants and valid states. Application coordinates use cases, source capabilities, and required Outbound Ports.                                     | No imports of or dependencies on concrete Adapters, Bootstrap, or SDKs.                                                                                    |
| Outbound Port                              | Consumers specify the minimum reads, writes, operations on other sources, or dispatch capabilities they need, including errors, atomicity, and redelivery semantics. | Never assume ownership of provider facts or expose technical handles or unrestricted generic CRUD to use cases.                                            |
| Outbound Adapter / Integration             | Implement Ports, technical protocols, and persistence. Apply pure source rules to conditional writes and shared transactions. Perform external effects after commit. | Never introduce business policies, source facts, or authorization decisions independently. Vendor acceptance proves neither business success nor delivery. |
| Bootstrap                                  | Assemble the verified Principal, named use case, and Port implementations in the same appropriate Scope. Connect event and response Adapters.                        | Never handle native database handles, recreate authorization decisions, own cross-Context CRUD, or start another transaction.                              |

Inbound and Outbound describe control flow relative to the use case, independently of data flow and import arrows. Incoming data can trigger outgoing responses, and LINE can have both Inbound and Outbound Adapters. Static dependencies follow the matrix above. Adapters depend on public consumer contracts, Bootstrap knows both sides, and Application has no knowledge of the Provider. When an existing named use case or typed callbacks for a single use case already express the Port, avoid adding an empty Bridge, LinePort, Interaction Context, Router, or Service Locator.

Integration handles external identifier syntax conversion, signature verification, credentials, technical endpoints, and transport formats. When a binding represents a business fact subject to authorization, rejection, change, revocation, or historical retention, the existing source charter defines its lifecycle and consistency. A Persistence Adapter implements it. Never reduce a business binding to a routing table. See the [current responsibility and bridging matrix](../design/line/group/interaction.md#責任與資料所有權) for LINE Group Binding. Its Operation ID does not imply an independent Interaction Context.

The LINE Messaging API and MINI App, Telegram Bot API, and Telegram Mini Apps are external entry points. Inbound Adapters verify the source according to each protocol, parse Postbacks or Callback Queries, convert intent, and obtain a Principal through trusted identity mapping. Inbound Ports accept only operation data defined by the source. Consumers define Outbound Ports according to actual needs. LINE or Telegram Integration Adapters handle vendor transport, and Firestore Persistence Adapters handle data reads and writes. Telegram reserves each bot-scoped update before handling private commands or callbacks. IAM owns two-way chat pairing and generation-bound consent. The personal activity consumer selects exactly one channel, and rechecks consent and source authority before sending. Mini App identity verification is read-only and grants no Principal. Delayed notifications require source authorization and a live reservation. Never switch channels on an uncertain outcome. Telegram diagnostics confer no subscription.

<a id="context-構件安置"></a>

#### Context component placement

Place Domain according to ownership of facts and invariants. Coordinate authorization and shared transactions in the source Application. Keep use case reads internal or let actual consumers determine the minimal Port or public contract. Adapters handle protocol formats. Before migrating an entry point, check the actor, resource, authorization, transaction, and output, then update the [operation contracts and inventory](operations.md) together. When comparing dependencies before and after a move, use the [directed architecture views](tooling/graphify.md#有向業務架構視圖) to trace symbols, collection ownership, and SDK calls. Select tests by [impact](workflow/pnpm.md#驗收入口).

<a id="context-內部依賴"></a>

#### Dependencies within a Context

The following graph traces imports through the actual modules for Project draft conversion. Both the use case and the persistence Adapter depend on the module defining the `Conversion` Port. Type edges also follow import direction.

<a id="diagram-07"></a>

```mermaid
flowchart TD
  Op["Bootstrap · Conversion operation"] --> Use["contracts/<module>-application.api.ts"]
  Use --> App["Application · convertDraftIssue"]
  App -->|Types| Port["Project · Conversion Port"]
  Use -->|Exported intent types| Port
  Op --> Bind["Bootstrap · Project dependency provider"]
  Bind -->|Inject use case within transaction| Use
  Bind --> Store["Project Adapter"]
  Store -->|Pure rules and types| Data["contracts/<module>-persistence.api.ts"]
  Data -->|Types| Port
  Bind --> Repo["Bootstrap · Repository collaboration entry point"]
  Op --> Access["Bootstrap · Repository access check"]
```

The [conversion operation](../../src/bootstrap/operations/project/project-item/project-convert-draft-issue.server.ts) passes the conversion function from the [Project Adapter](../../src/infrastructure/persistence/project/firestore/project-main.server.ts) to the [use case](../../src/contexts/collaboration/application/project-convert-draft-issue.command.ts). The [dependency provider](../../src/bootstrap/dependencies/project/firestore/project-main.server.ts) injects Application’s conversion and paginated projection functions along with Repository’s creation and verification capabilities. The Adapter supplies data and conditional writes in the same attempt. Project decides how to handle retries, binding, and disclosure. The conversion use case depends on its own Context’s [Conversion Port](../../src/contexts/collaboration/application/project-convert-draft-issue.out-port.ts).

| Context component    | Allowed dependencies and responsibilities                                                                                                                                                                                                                  |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `domain/`            | Local Domain and pure Core mechanisms only. Bind approved cross-Context contracts outside Domain. Keep invariants and internal Domain Events free of Application, Ports and I/O.                                                                           |
| `application/`       | Local Domain, required Ports, Core, necessary pure contracts, and registered public interfaces of other Contexts. Coordinate Commands, Queries, and Event Handlers. Prefer local type definitions to imports through the Context’s own public entry point. |
| `application/*-port.ts` | Express only consumer requirements, necessary domain types, and data contracts. Never depend on concrete implementations or import calling use cases.                                                                                                      |
| `contracts/`         | Separate contracts as specified above. Pure contracts cannot export private use cases, technical implementations, or credentials. Publishers expose cross-Context integration events.                                                                      |

Only `contracts/<module>-application.api.ts` can connect use cases to Bootstrap. Other contracts and Ports cannot depend back on use cases through re-exports or local services, even for types alone. Place commands shared by transport and use cases in `application/*-port.tsin/`, and data capabilities implemented by Adapters in `application/*-port.tsout/`. Keep types used by only one use case beside it. Avoid empty interfaces.

<a id="context-內部構件與跨域協作"></a>

### Context components and cross-Context collaboration

The [Context Map](../../src/contexts/domain-map.md#context-map上下文關係) describes who provides and consumes business capabilities. The [direct import registry](../../src/contexts/context-mapping.json) records only “consuming file → target Context.” The map shows capability flow from the provider’s perspective. The registry tracks imports from the consumer’s perspective.

<a id="diagram-08"></a>

```mermaid
flowchart TD
  Repository -->|Relationship, role, and account contracts| IAM
  Repository -->|Public activity and information contracts| Resource
  Resource -->|Group bindings| IAM
  Project --> IAM
  Project -->|Issue read contract| Repository
```

Architecture checks group direct imports by Context and compare every node and directed edge with the graph above. Each line contains one Context name or one direct import edge, optionally labeled with its purpose after the arrow. Repository Content uses Resource’s pinned revision types. [Resource.Financial](../../src/contexts/operations/resource/domain/financial/model.md) now groups budgets, expense reconciliation, and the Points ledger while preserving their respective authorizations, ledger invariants, and original transactions. Repository publishes check-out facts. A named event use case in Resource.Financial consumes them, and Bootstrap injects the original Finance transaction dependencies. Project obtains Issue closure reasons and visible source fields from public Repository contracts. Project retains control over inclusion, archiving, and views. See the graph above for runtime wiring of draft conversion.

- Direct cross-Context imports must use an approved public contract and be registered per consumer in the [static dependency map](../../src/contexts/context-mapping.json). Remove the registration with the last reference. A graph edge grants no permission to other files.
- Check for cycles at both module and Context levels. Relationship in IAM provides pure models. Account uses them directly within IAM, while Repository accesses them through IAM’s public contracts. Repository.Content governs announcements. Resource.Intangible governs conversation evidence, confirmation and digests. Preserve compatibility with existing account.* and content.* operation identifiers and transport paths.
- Never access another Context’s private Domain, Application, Port implementations, or data collections directly. Check runtime callbacks and event delivery separately for feedback loops, partial success, and redelivery. The static graph cannot establish these properties.

<a id="領域模組"></a>

## Domain modules

[Open the full guide](architecture/domain-modules.md).

<a id="領域模組的開發基線"></a>

[Development baseline for domain modules](architecture/domain-modules.md#領域模組的開發基線)

<a id="ui-組合與責任"></a>

## UI composition and responsibilities

[Open the full guide](architecture/ui-composition.md).

<a id="職責與驗收矩陣"></a>

[Responsibility and verification matrix](architecture/ui-composition.md#職責與驗收矩陣)

<a id="頁面與導航"></a>

[Pages and navigation](architecture/ui-composition.md#頁面與導航)

<a id="儲存庫設定的依賴路徑"></a>

[Dependency paths for repository settings](architecture/ui-composition.md#儲存庫設定的依賴路徑)

<a id="讀取快取與重讀"></a>

[Reads, caching, and rereads](architecture/ui-composition.md#讀取快取與重讀)

<a id="infrastructure-技術實作"></a>

## Infrastructure implementation

[Open the full guide](architecture/infrastructure.md).

<a id="外部-sdk-套件"></a>

[External SDK packages](architecture/infrastructure.md#外部-sdk-套件)

<a id="執行流程"></a>

## Execution flows

[Open the full guide](architecture/execution-flows.md).

<a id="服務端-query-與-command"></a>

[Server-side Queries and Commands](architecture/execution-flows.md#服務端-query-與-command)

<a id="跨-context-協作方式"></a>

[Cross-Context collaboration patterns](architecture/execution-flows.md#跨-context-協作方式)

<a id="同步呼叫"></a>

[Synchronous calls](architecture/execution-flows.md#同步呼叫)

<a id="共同交易"></a>

[Shared transactions](architecture/execution-flows.md#共同交易)

<a id="整合事件與可靠投遞"></a>

[Integration events and reliable delivery](architecture/execution-flows.md#整合事件與可靠投遞)

<a id="line-整合與執行環境約束"></a>

## LINE integration and runtime constraints

[Open the full guide](architecture/runtime-constraints.md).

<a id="line-能力族群與路徑分類"></a>

[LINE capability groups and paths](architecture/runtime-constraints.md#line-能力族群與路徑分類)

<a id="line-身分驗證"></a>

[LINE authentication](architecture/runtime-constraints.md#line-身分驗證)

<a id="liff-瀏覽器原生操作"></a>

[Native LIFF browser operations](architecture/runtime-constraints.md#liff-瀏覽器原生操作)

<a id="line-服務端主動操作"></a>

[Server-initiated LINE operations](architecture/runtime-constraints.md#line-服務端主動操作)

<a id="line-webhook-接收"></a>

[Receiving LINE Webhooks](architecture/runtime-constraints.md#line-webhook-接收)

<a id="m03-批次處理的提交順序"></a>

[Commit order for M03 batch processing](architecture/runtime-constraints.md#m03-批次處理的提交順序)

<a id="變更與驗收"></a>

## Changes and verification

Identify one required success case and one counterexample that must be rejected. Select the smallest verification scope that distinguishes them. Documentation describes rules. Keep test results and commit evidence in Git or CI. Never relax rules to accommodate existing violations or describe target configurations as completed wiring.

<a id="機械化驗收規則"></a>

### Automated verification rules

| Property to establish                        | Verification entry point and passing criteria                                                                                                                                                                                                                                                                          |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dependency direction and public entry points | `pnpm check:dependencies` checks module direction, permitted entry points, and cycles. When changing rules, exercise allowed and rejected imports using the [boundary cases (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/architecture/boundaries.test.mjs). |
| Contracts and ownership                      | Run `pnpm check:contracts`. Review instruction chains, SDK use, loading boundaries, transactions, collection ownership and cross-Context registrations separately. Remove obsolete registrations when removing imports.                                                                                                |
| Operation compatibility                      | Check Operation IDs, transport validation, and output mapping. For HTTP changes, also run `pnpm check:api-docs` and check the [API inventory](../../src/routes/api/README.md). Verify platform protocols through their original entry points.                                                                          |
| Types and browser isolation                  | Run `pnpm typecheck` and `pnpm build` as applicable. Inspect production artifacts, budgets and actual browser requests for privileged modules, settings or SDKs. Record any unmeasured cases.                                                                                                                          |

For a directed import graph, run `pnpm exec depcruise --config .dependency-cruiser.mjs --output-type json src`. Compare resolved source and target paths against the architecture overview. Grouped edges can be bidirectional even when individual modules have no cycles.

For cross-Context edges, compare consumer paths and target Contexts with the registry in both directions before grouping by Context. Inspect each source’s `firestore-collections.json` separately. Use the [review checklist](verification/ast.md) and [graph comparison](tooling/graphify.md#有向業務架構視圖).

<a id="runtime-協作與領域邊界複核"></a>

### Reviewing runtime collaboration and domain boundaries

| Risk                        | Results to observe at production entry points                                                                                                                                                                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Identity and authorization  | Invalid or expired credentials, incorrect audiences, and Provider mismatches must never create sessions. Check normal access, revocation, transfers, and delayed responses for unauthorized fields, counts, or exports.                                                  |
| Transactions and redelivery | Check eligibility on both sides, concurrency conflicts, persistent state after rejection, interruptions after commit, and retries of the same intent. Confirm there are no partial writes, false success events, or duplicate local effects.                             |
| UI and read costs           | Check visible content and actual requests after direct navigation, reload, back navigation, refocus, reconnection, and identity changes. Evaluate cost using the [global read checks](../design/collaboration/global-resource-views.md#6-驗收矩陣).                      |
| External platforms          | Verify missing and invalid signatures, body tampering, concurrency, redelivery, and unknown external outcomes. Use the LIFF simulator for environments, cancellations, and rejections. Verify real capabilities separately on a controlled Channel and physical devices. |

Before transferring responsibilities, use the [boundary review](../../src/contexts/domain-map.md#邊界複核) to confirm previous and new owners, existing consumers, data retention, compatible contracts, and cutover conditions. Update affected source charters, Ports, wiring, and dependency registrations. Verify rejection and redelivery before removing old paths. Keep open issues in [verification priorities](../../src/contexts/domain-map.md#待驗證優先序). Follow the [pnpm guide](workflow/pnpm.md#驗收入口) for test selection and full regression timing.

## Platform review

Use [ADR-0007](../architecture/adr/0007-platform.md) to review the distinction between contract owner, decision and custody. Compare strategy snapshots before and after each handover.
