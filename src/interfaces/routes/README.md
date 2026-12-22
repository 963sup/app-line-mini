<a id="路由與協定入口"></a>

# Routes and Protocol Entry Points

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Transport handles format, identity, and results; it does not directly call private Domain code or databases.

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Transport Routes"]
    Root --> N1["api · HTTP route registration"]
    Root --> N2["functions · RPC placement guide (documentation only)"]
    Root --> N3["__root.tsx · Shared root route"]
    Root --> N4["Bootstrap · Trusted identity and use case wiring"]
```

Subpaths: [api](api/README.md#diagram-overview) · [functions](functions/README.md#diagram-overview).

TanStack Start Server Routes and Server Functions handle server entry, transport validation, and result mapping; they do not own business policies. Page routes belong to [App Page Routes](../app/pages/README.md).

Vite Virtual File Routes explicitly mounts named App Pages/Layouts and scans `src/interfaces/routes/api/` and mounts the LINE and Telegram callbacks explicitly from `src/interfaces/webhooks/`, both sharing `__root.tsx`. The owning Context keeps HTTP handlers and RPC implementations under `adapters/inbound/`, outside route scanning. Framework root entry points router.tsx, start.ts, and generated routeTree.gen.ts remain at the src/ root and are not moved here.

Single-source Handlers and RPCs are grouped by source Context. Cross-source LINE group notification entry points belong in `contexts/communication/adapters/inbound/http/line/`; each source operation independently verifies group bindings, conversations, and notification settings.

<a id="職責矩陣"></a>

## Responsibility Matrix

| Component                   | Ownership                                                         | Not Responsible For                                       |
| --------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------- |
| __root.tsx                  | Root document and framework shell wiring                          | Source business capabilities                              |
| api/                        | HTTP URL, method, transport validation, status code, and response | Business authorization and state transitions              |
| adapters/inbound/http/      | Named HTTP Adapter, request and result mapping                    | Route scanning and business policy                        |
| adapters/inbound/functions/ | Named createServerFn, RPC input and identity consistency          | HTTP URL declarations and private business implementation |

<a id="靜態依賴"></a>

## Static Dependencies

Verify against the [Cross-boundary Dependency Matrix](../../../docs/development/architecture.md#跨邊界依賴矩陣), `AGENTS.md`, and [Architecture Check Guide](../../../docs/development/verification/ast.md). Trace App and read RPCs from named File Route pages or Loaders. See [Repository Resource Route](../app/layouts/repository/repository-main.route.tsx) for an example of a Loader query. Locate external HTTP and Server Function execution wiring in the [Operation Inventory](../../../docs/development/operations.md).

<a id="內部構件分類"></a>

## Internal Component Classification

| Component                    | Placement Rule                                                                                                                                                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| route.ts / index.ts          | HTTP method and server.handlers binding                                                                                                                                                                                  |
| `<operation>.http.server.ts` | HTTP Adapter for source capabilities under adapters/inbound/http/                                                                                                                                                        |
| `<operation>.functions.ts`   | Named RPC under adapters/inbound/functions/                                                                                                                                                                              |
| Operation Contract           | `contexts/<subdomain>/contracts/<module>-*.contract.ts` owns shared Valibot Schema and metadata. RPC-specific composition formats may use source field Schemas; Routes validate fields and options for that entry point. |

Page-specific arrangements belong to app/pages, shared shells to app/layouts, and business UI, mutations, and caches to Features/Workflows; Route handles only URL and transport entry.

<a id="程式安置決策樹"></a>

## Code Placement Decision Tree

Bootstrap assembles use cases and technical dependencies; App owns pages, interactions, and workflows; check remaining responsibilities against Infrastructure or Core.

What does the entry point handle? (Page URL, navigation, parameters, or Loader) → Named Page or Layout Native Route; What does the entry point handle? (External HTTP or Webhook) → HTTP registration in api/ or webhook registration in ../webhooks/; source transport handlers in Context inbound adapters; What does the entry point handle? (In-app RPC) → adapters/inbound/functions/; What does the entry point handle? (Shared transport schema or business policy) → Source Context; What does the entry point handle? (Other) → Check composition, presentation, or technical responsibility with the repository-wide decision tree.

External HTTP and in-app RPC may share the same Operation Contract and business use case; do not establish a second business policy because the transport entry differs. Existing platform-specific protocols retain their original entry points.

<a id="公開入口"></a>

## Public Entry Points

Page Route exports the native TanStack Route; HTTP uses server.handlers and named handlers; RPC uses named createServerFn declarations. Page data, callbacks, and link slots are passed to App via Props. Wire using Route.useSearch, Route.useNavigate, Link, and native type inference without passing Route objects down to Features. Cross-capability pages directly use named source operation contracts and Bootstrap wiring, without retaining generic dispatch protocols. See the [Operation Inventory](../../../docs/development/operations.md) for shared operation contracts and [api/README.md](api/README.md) for HTTP inventory. Locate source contracts and Bootstrap public operations before adding an operation.

The Content main tab of a repository defaults to documents at /content/documents. Subpages are files and documents in that order; switching retains the branch. The legacy /content/slots preserves the branch and redirects to the file list. The file list uses `/repositories/$ownerId/$repositoryId/content/files`, details are under `$fileId`, and fixed revisions use URL fragments. Legacy `/files` list and detail links redirect to their corresponding new pages. Content's file module owns file queries, mutations, downloads, and revisions. Current scope and authorization of the source Repository are obtained through existing contracts. [Content Routes](../app/layouts/repository/repository-content.route.tsx) · [File Model](../../../docs/domain/resource.model.md#domain-information-file-cases).

<a id="命名規範"></a>

## Naming Conventions

Pages use filenames with business semantics; HTTP continues using Directory Routes. Examples: `pages/iam/account/iam-organization.route.tsx`, `layouts/repository/repository-actions.route.tsx`, and `webhooks/line/route.ts`.

Path Params retain domain model Id, Number, and Slug, such as fileId, discussionNumber, and slug; index and parent routes follow existing Route IDs, and renaming files must not change URLs. HTTP Adapters use `<operation>.http.server.ts`, and RPC uses `<operation>.functions.ts`; named page components belong to App. [TanStack File Naming Conventions](https://tanstack.com/router/latest/docs/framework/react/routing/file-naming-conventions).

<a id="狀態與快取管理"></a>

## State and Cache Management

Routes own Path Params, Search Params, Loader, BeforeLoad, redirect, navigation, and error boundaries. Loaders may use named query RPCs to preload data under existing contracts; source Features manage Query Keys, query caches, forms, and mutations, while Workflows coordinate cross-domain caches. The account selected in routing is only the navigation scope and cannot override resource owners or serve as authorization evidence. Identity switching, revocation, and late responses must be accepted under existing Session/cache contracts.

<a id="開發範例"></a>

## Development Examples

The existing [HTTP Inventory](api/README.md) links back to production Routes, Handlers, and Operation Contracts. Wire new Mini App pages to Vite Virtual File Routes through the native Route of the named Page or Layout; for in-app business operations, source Features call named RPCs; external HTTP uses existing methods and URLs to access the same Bootstrap use case. Existing [LINE Webhook](../webhooks/line/route.ts), [Firebase Token](api/firebase-token/route.ts), and [Firebase Session](api/firebase-session/route.ts) retain platform-specific wiring.

<a id="驗收"></a>

## Verification

Verify direct navigation, reloads, parameters, search, and rejection from actual URLs. Reread results after mutations. External HTTP also requires checking method, status, and response. Use `pnpm check:api-docs` to verify inventory synchronization and regenerate with `pnpm docs:api` if needed. For framework entry points or browser dependencies, check production builds and Bundles according to the guide.

The HTTP API README is maintained by the existing generator, listing methods, paths, Routes, server modules, and contracts as the directory's structural index; do not manually duplicate the route tree.

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="責任與依賴"></a>

### Responsibilities and Dependencies

Shared root handles the framework shell → api mounts HTTP; api mounts HTTP → Context handlers remain outside route scanning; Context inbound adapters provide RPC independently of route scanning; Shared root handles the framework shell → App declares pages.

[Shared Root](__root.tsx)

[Cross-layer Dependencies](../../../docs/development/architecture.md) · [Design Trade-offs](#spec-設計決策)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="使用需求"></a>

### Usage Requirements

Internal UI and external callers can execute the same business intent through their respective protocols and receive consistent source decisions. See [Layer Responsibilities](#architecture) for scope.

<a id="驗收案例"></a>

### Verification cases

Select applicable entry points according to the [Acceptance Guide](../../../docs/development/workflow/pnpm.md).

Both entry points execute the same intent with equal eligibility and resource → Consistent source decision, with each response following its transport contract; RPC requested principal differs from verified session → Reject the operation, with no business writes or private data returned.

<a id="延伸驗證"></a>

### Extended Verification

Inspect the generated route tree to confirm handlers and RPCs have not become page routes.

<a id="spec-設計決策"></a>

<a id="設計決策"></a>

### Design Decisions

HTTP retains published methods, paths, and status codes. RPC executes with the server-verified Principal; expectedSubject is only used to compare sessions, preventing callers from choosing identities themselves.

<a id="spec-圖解"></a>

<a id="圖解"></a>

### Diagram guide

Method names in the diagram only illustrate sequencing.

RPC first compares Session and trusted subject; only matching requests proceed to source use case authorization, while mismatches are rejected directly.

<a id="施工順序"></a>

## Implementation sequence

<a id="變更時的建議順序"></a>

### Recommended Change Sequence

Map transport entry points to source Operations using the operation guide → Check resource/action combinations, input validation, and response mapping; Check resource/action combinations, input validation, and response mapping → Compare results before and after changes using acceptance cases; Compare results before and after changes using acceptance cases (uncovered conditions) → Record in the checklist.

[Operation Guide](../../../docs/development/operations.md) · [Acceptance Cases](#spec) · [Checklist](#todo)

<a id="todo"></a>

<a id="待核對"></a>

## Pending verification

<a id="後續變更時核對"></a>

### Checks for Subsequent Changes

- [ ] Inspect the generated route tree to confirm handlers and RPCs have not become page routes.
- [ ] Use [Acceptance Cases](#spec) to record steps to reproduce, actual results, and evidence locations for an RPC requested principal that differs from the verified session.
