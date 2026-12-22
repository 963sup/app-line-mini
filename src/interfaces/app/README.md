<a id="應用呈現層"></a>

# Application Presentation Layer

<a id="路徑責任總覽"></a>

## Directory responsibility overview

App is a presentation-facing inbound Adapter: it renders and coordinates user interactions through named capabilities. Ports belong to their consumers, Bootstrap binds implementations, and source Application coordinates business transactions; UI Workflows coordinate only separately committed steps, rereads and recovery.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["App responsibilities"]
    Root --> N1["Pages · Complete screens and routes"]
    Root --> N2["Layouts · Parent layout and lifecycle"]
    Root --> N3["Widgets · Cross-capability UI composition"]
    Root --> N4["Workflows · Cross-step coordination"]
    Root --> N5["Features · Named capabilities and queries/mutations"]
    Root --> N6["Query · Shared cache refresh"]
    Root --> N7["Feedback · Shared error presentation"]
    Root --> N8["i18n · Locale and formatting"]
    Root --> N9["Styles · Global CSS"]
```

Subpaths: [features](features/README.md#diagram-overview) · [feedback](feedback/README.md#diagram-overview) · [i18n](i18n/README.md#diagram-overview) · [layouts](layouts/README.md#diagram-overview) · [pages](pages/README.md#diagram-overview) · [query](query/README.md#diagram-overview) · [styles](styles/README.md#diagram-overview) · [widgets](widgets/README.md#diagram-overview) · [workflows](workflows/README.md#diagram-overview).

`pages/` composes complete pages, `layouts/` manages shared layouts, `features/` provides domain capabilities, `widgets/` composes cross-domain UI, `workflows/` orchestrates user journeys, [feedback/](feedback/README.md) maintains shared operation feedback, error presentation, and notification prompts, and `styles/` maintains global styles. Page URLs and native Route declarations are owned by [Pages](pages/README.md) and [Layouts](layouts/README.md) according to responsibility; HTTP/RPC entry points belong to [Transport Routes](../routes/README.md), server wiring to [bootstrap](../../bootstrap/README.md). [Current Architecture](../../../docs/development/architecture.md)

<a id="目錄結構"></a>

## Directory Structure

Choose responsibility directories according to the [Code Placement Decision Tree](#程式安置決策樹). The table is a placement template under `app/`, not a requirement to precreate directories or move current implementations.

| Path                                                             | Components and Purpose                                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `features/<module>/<capability>/`                                | `components/` domain UI, `hooks/` interaction and subscription lifecycle, `queries/` queries and cache contracts, `mutations/` submission and cache coordination, `forms/` forms and input state, `models/` UI models and conversions. Provide named `*.entry.ts` capability boundaries as needed. |
| `workflows/<journey>/`                                           | `components/`、`hooks/`、`steps/`、`state/`、named `*.entry.ts`                                                                                                                                                                                                                                    |
| `layouts/<scope>/`, `pages/<resource>/`, `widgets/<capability>/` | Shared screen framework, complete pages, and composition components; see [Responsibility Matrix](#職責矩陣) for division of work.                                                                                                                                                                  |
| `i18n/`                                                          | Cross-page Locale, compiled translations, and formatting; does not own business facts.                                                                                                                                                                                                             |
| `feedback/`, `styles/`                                           | Shared operation feedback and error presentation; global styles and Design Tokens.                                                                                                                                                                                                                 |

Named capability queries, mutations, forms, and query keys belong to source Features, such as [Project To-dos](features/project/task/project-task.entry.ts). [Confirmed Work Workflow](./workflows/confirmed-work/confirmed-work-public.entry.ts) coordinates account and repository selection, Repository receipt selection slots, and interaction rereads for group chats and direct lists.

Current Features include named platform tool capabilities such as `rich-menu/` and `geolocation/`; they do not require new Bounded Contexts. Shared error text and read-failure prompts belong to `feedback/`; consumers determine retry actions. Create subdirectories only when multiple components clearly share responsibility; prefer existing source capability files and naming.

<a id="職責矩陣"></a>

## Responsibility Matrix

| Directory | Ownership                                                                                                                    | Not Responsible For                                                                               |
| --------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| features  | Source domain capabilities, UI, forms, queries, mutations, drafts, and subscriptions                                         | Cross-domain workflows, business authorization, and persistence invariants                        |
| feedback  | Shared operation feedback, error presentation, notification prompts, and presentation rules                                  | Business error semantics, success conditions, retry policy, Router error boundaries, domain state |
| layouts   | Shared shells, sidebars, content slots, parent Routes, and scope Providers                                                   | Page-specific content and direct data reads/writes                                                |
| pages     | Complete screens, page-specific URLs, navigation, composition, and arrangement                                               | Business queries, mutations, and direct data reads/writes                                         |
| query     | [Rereads by Key](query/query-refresh.model.ts), handling within-batch deduplication, unfinished reads, and cache replacement | Business query keys, mutation impact scope, authorization, and data access                        |
| styles    | Global CSS, themes, Design Tokens                                                                                            | Capability-specific CSS and business state                                                        |
| widgets   | Cross-domain capability display composition, event wiring, slots                                                             | Multi-step mutation order, direct RPC or platform operations                                      |
| workflows | Cross-domain steps, partial success, retries, cross-domain cache coordination                                                | Server business invariants, direct RPC or platform operations                                     |

<a id="靜態依賴"></a>

## Static Dependencies

Verify against the [Cross-boundary Dependency Matrix](../../../docs/development/architecture.md#跨邊界依賴矩陣), `AGENTS.md`, and [Architecture Check Guide](../../../docs/development/verification/ast.md). Trace page composition to named Layouts, Widgets, Workflows, or Features. For remote data, trace source Features to query RPCs or named browser Adapters. Existing Rules-authorized direct Firestore actions use the owning Context’s browser persistence Adapter; Features do not import the SDK or generic live-collection machinery.

<a id="內部構件分類"></a>

## Internal Component Classification

| Component     | Placement Rule                                                                             |
| ------------- | ------------------------------------------------------------------------------------------ |
| components    | With the Feature, Widget, Workflow, Page, or Layout that owns actual screen responsibility |
| hooks         | With the capability that owns the interaction, subscription, or workflow lifecycle         |
| queries       | Source Feature; query options, Query Keys, data reads                                      |
| mutations     | Source Feature; named operations, submission status, source cache invalidation             |
| forms         | Source Feature; journey-specific forms may remain in Workflow                              |
| models        | UI-specific View Models and conversions; do not redefine Domain Models                     |
| steps / state | Workflow-specific cross-domain steps, partial success, and recovery state                  |

Prefer existing flat, named `<module>-<concept>.<role>` files (for example, operation, query-key and hook models) over classification directories for single files. Generic interaction primitives without business semantics belong to shadcn; do not add components, hooks, services, utils, lib, store, or types at the app root as ownership-free storage directories.

<a id="程式安置決策樹"></a>

## Code Placement Decision Tree

Server business policies and persistence invariants belong to source Contexts.

- Primary presentation responsibility? (Route, URL, or loader) → Named Page or Layout; Primary presentation responsibility? (Screen composition) → Composition scope?; Composition scope? (Shared framework) → layouts/.
- Composition scope? (Complete page or page-specific) → pages/; Composition scope? (Cross-domain capability display and wiring) → widgets/; Primary presentation responsibility? (Operations and coordination) → Who owns interactions?
- Who owns interactions? (Cross-domain steps, partial success, or cache coordination) → workflows/; Who owns interactions? (Specific domain or platform tool) → features/; Primary presentation responsibility? (Shared presentation) → What is shared?
- What is shared? (Global visual standards) → styles/; What is shared? (Generic operation feedback) → feedback/; What is shared? (Other) → Check shadcn or existing technical responsibilities.

Determine placement by primary component responsibility rather than file form. Complete pages should still delegate independently usable domain operations to Features, and cross-domain steps to Workflows; page-specific arrangement does not require an additional Widget.

<a id="公開入口"></a>

## Public Entry Points

| Directory           | Public Method                                                                                |
| ------------------- | -------------------------------------------------------------------------------------------- |
| features            | Named `*.entry.ts` capability boundaries; pure query keys follow existing explicit contracts |
| widgets / workflows | Named exports from each capability or journey's `*.entry.ts`                                 |
| pages               | Named page components and auxiliary functions required by Routes                             |
| layouts             | Named Layouts, Entries, Contexts, and slots                                                  |
| feedback / styles   | Existing named utilities or global CSS entry points                                          |

MUST confirm actual consumers before adding exports; root barrels that expose all private components are prohibited. Inject routing capabilities through props, callbacks, and slots rather than passing Route objects or navigation implementations down to Features.

<a id="命名規範"></a>

## Naming Conventions

Retain source product terminology: kebab-case directories and files, PascalCase components and types, camelCase functions, and use-prefixed Hooks. Owned App files follow `<module>-<concept>.<role>`. The module prefix identifies the local presentation capability (not necessarily the Bounded Context); business ownership remains in the Domain Map. Name the concept by actual responsibility, not a generic helper or a directory alone.

| Role          | Meaning                                                                                                                                                                                      |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.route.tsx`  | Native Route registration, including a colocated screen when needed; preserve Route IDs and URLs.                                                                                            |
| `.page.tsx`   | Complete composed screen rendered by a Route without its own native Route declaration.                                                                                                       |
| `.layout.tsx` | Shared shell, slots, Provider or layout lifecycle.                                                                                                                                           |
| `.view.tsx`   | Rendered or deliberately mounted React component, including lifecycle-only components.                                                                                                       |
| `.model.ts`   | Non-rendering presentation data, state, formatting, hooks, query options, or client operation coordination. A module with both queries and mutations is an operations model, not query-only. |
| `.entry.ts`   | Named public capability or journey entry, including direct or lazy exports.                                                                                                                  |

Do not rename framework-convention files, generated Router/Paraglide artifacts, shadcn registry primitives, or external URL/Operation IDs to force this taxonomy. Verify actual exports and consumers before changing a role; no new generic directories or forwarders are required.

<a id="狀態與快取管理"></a>

## State and Cache Management

| State                                            | Owner          |
| ------------------------------------------------ | -------------- |
| URL, Search Params, navigation                   | Routes         |
| Page-specific display state                      | Page           |
| Shared shells and scope Providers                | Layout         |
| Domain queries, mutations, drafts, subscriptions | Source Feature |
| Cross-domain steps, partial success, recovery    | Workflow       |
| Cross-domain composition display and wiring      | Widget         |
| Actual business state and authorization          | Source Context |

Use existing TanStack Query and scoped QueryClient; scope Query Keys by verified identity, resource, and existing contracts. Source Features manage their own cache invalidation, while Workflows coordinate cross-domain invalidation and rereads. Identity switches, revocation, and late old responses must not retain or restore invalid data. UI state or caches must not serve as authorization evidence. DOM, LIFF, and Web SDK start according to client lifecycle; SSR must not perform privileged or browser-specific operations.

<a id="mini-app-帳戶與查詢"></a>

## Mini App Accounts and Queries

[Account Selection Workflow](workflows/account-selection/account-selection-use-account-selection.model.ts) uses Account Feature directory data and updates relevant Queries when permissions change. See [Mini App Shell](layouts/README.md) for Query Client lifecycle during identity switches.

<a id="開發範例"></a>

## Development Examples

Consumer UI assembly follows the [shadcn Guide](../../../docs/development/stack/shadcn.md#使用端組裝要求); load applicable skills according to [Intent](../../../docs/development/stack/tanstack.md#intent) for TanStack implementation. Explain necessary design reasons such as cache scope, subscriptions, and SSR under root comment rules.

| Requirement                           | Placement                            |
| ------------------------------------- | ------------------------------------ |
| Issue creation, comments, and queries | features/repository/issue            |
| GPS tool                              | features/geolocation                 |
| Repository pages and shared shells    | pages/repository, layouts/repository |
| Shared error prompts and global theme | feedback/, styles/globals.css        |

The existing directories above illustrate placement; they do not assert every capability is complete or accepted.

<a id="驗收"></a>

## Verification

Verify direct navigation, reload, return paths, and rejection from affected pages. Shell changes cover desktop, mobile, keyboard, focus, and Outlet. Workflow changes cover partial success, retries, and cache recovery. For browser dependencies or routing wiring, select production Build, Bundle, and representative browser cases according to the guide.

<a id="載入邊界"></a>

## Loading Boundaries

Code and data lifecycles are determined by four demand levels: Runtime (Router/React/base styling), Session (identity/required workspace shell), Route (current page capabilities), and Interaction (actual expansion or operation). Higher levels do not statically import functions needed only below. Use named capability entry points, React lazy/Suspense, and Router native route splitting without introducing generic Loader frameworks. Authorization monitoring is essential Session functionality; specific SDKs may load independently but must not be delayed until user interaction. The first authoritative snapshot rechecks source permissions during loading. The home timeline loads only capabilities needed by the timeline; calendars, summaries, credentials, and creation forms load on actual demand.

[Repository Views](../../../docs/design/repository/reactive-views/README.md) reread on demand through authorized queries, merging source keys in batches for the same behavior.

Live Collection identity is shared by the current Session QueryClient using capability and subject; Query holds only source objects, not a second copy of business data. Actual Live Query observers start Firestore subscriptions, released when the last observer leaves. Identity switches still rebuild QueryClient; failed sources can be retried together. Preload only by concrete navigation intent rather than preloading all business modules. Lazy loading does not replace server authorization.

Use the archived cases as a checklist for fresh measurements. Use Architecture AST to verify startup static reachability, Bundle to verify production artifact modules and sizes, and Browser to verify actual demand requests and source rereads. Distinguish the cost of static Shell, automatically started home capabilities, and explicitly requested interactions; merely replacing synchronous import with unconditional dynamic import does not establish download elimination. Actual device performance requires measurement on real networks/devices, and LCP or INP cannot be inferred from gzip size.

<a id="頁面與導航"></a>

## Pages and Navigation

Vite uses native TanStack Virtual File Routes to explicitly mount named Page/Layout modules and parent-child relationships; HTTP still scans Directory Routes. Route declarations may reside directly in the named pages owning the screen; retain named wiring modules only for independent parameter, search, navigation, redirect, or lazy-loading responsibility. Use native Link, Outlet, Route hooks, and type inference; do not create Router abstractions or parallel directories. Generated files are maintained by the framework.

/ is the login entry point; /home can open directly. Existing view search parameters (dashboard, notifications, or profile) preserve parameters and fragments when redirecting after login; deep links do not route through the home page. After LIFF initialization and Session verification, resolve the destination, then start MiniApp Shell, Account Directory, and resource queries. In-app navigation retains the same Session and QueryClient. Entry points do not read business data. Home, Dashboard, Feed, Browse, Explore, Search, and Profile check MiniAppContext before mounting lazy screens.

Loader/BeforeLoad only read or decide navigation and may be safely rerun; obtain source reads through public Feature entries. Direct App RPC imports belong only to Features; Project and Repository parent Layouts must migrate their existing direct Loader RPC imports. Path, Search, workspace selection, and caches do not grant authorization; source Features and server use cases still manage business operations.

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="責任與依賴"></a>

### Responsibilities and Dependencies

Pages declare page routes → Layouts manage parent lifecycle and Outlet; Workflows orchestrate multi-step journeys → Features own operation interfaces.

[Pages](pages/README.md) · [Layouts](layouts/README.md)

[Cross-layer Dependencies](../../../docs/development/architecture.md) · [Design Trade-offs](#spec-設計決策)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="使用需求"></a>

### Usage Requirements

Users who open a page through a deep link can identify the current resource, execute available operations, and confirm results after connectivity interruptions. See [Layer Responsibilities](#architecture) for scope.

<a id="驗收案例"></a>

### Verification cases

Select applicable entry points using the [Acceptance Guide](../../../docs/development/workflow/pnpm.md).

- Preload or refresh deep link → Retain parent layout; Loader only reads or redirects; User explicitly submits → Confirmed result received?; Confirmed result received? (Yes) → Display source result.
- Confirmed result received? (No) → Mark unconfirmed and reread source; Mark unconfirmed and reread source (confirmed) → Display source result; Mark unconfirmed and reread source (still unknown) → Remain unconfirmed.

<a id="延伸驗證"></a>

### Extended Verification

Switch accounts and delay the previous account's query response to verify old data does not reappear.

<a id="spec-設計決策"></a>

<a id="設計決策"></a>

### Design Decisions

Preloads can run repeatedly, so Loaders only read data or decide redirects. Only explicit user submissions trigger writes; steps that must succeed together belong in server transactions.

<a id="施工順序"></a>

## Implementation sequence

<a id="變更時的建議順序"></a>

### Recommended Change Sequence

Locate page and source Operation ID, distinguish navigation from direct operations → Check query scope, submission, and feedback components, retaining feedback; Check query scope, submission, and feedback components, retaining feedback → Compare before-and-after results using acceptance cases; Compare before-and-after results using acceptance cases (uncovered conditions) → Record in checklist.

[feedback](feedback/README.md) · [Acceptance Cases](#spec) · [Checklist](#todo)

<a id="todo"></a>

<a id="待核對"></a>

## Pending verification

<a id="後續變更時核對"></a>

### Checks for Subsequent Changes

- [ ] Switch accounts and delay the previous account's query response to verify old data does not reappear.
- [ ] Use [Acceptance Cases](#spec) to record reproduction steps, actual results, and evidence locations for an interrupted response after submission.
