# UI composition and responsibilities

<a id="ui-組合與責任"></a>

When a screen displays multiple sources, first compose their public capabilities in the Page. Extract shared presentation and wiring into a Widget. Extract a Workflow only when steps must handle partial success, retries, or cross-Context caches. A source Feature owns data and interactions for a single capability. Delegate operations that cannot tolerate partial success to a server use case.

<a id="職責與驗收矩陣"></a>

## Responsibility and verification matrix

| Location                                                                | Responsibilities and available entry points                                                                                                                          | Verification                                                                                                                                |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Page Route · `app/pages` and `app/layouts` files matching `*-route.tsx` | Declare URLs, Search, read-only Loaders, BeforeLoad, Redirect, error boundaries, and navigation. Connect screens via named props, callbacks, Link, and Outlet.       | Preserve consistent lifecycles for direct links, reloads, back navigation, and nested routes. Rerunning a Loader causes no business writes. |
| Page · `app/pages`                                                      | Compose Layouts, Widgets, Workflows, and Features. Accept route data and slots.                                                                                      | Never access route objects directly or perform transport. After navigation, show only the current resource.                                 |
| Layout · `app/layouts`                                                  | Share frames, navigation, slots, and focus. May use public Layouts, Widgets, Workflows, and Features.                                                                | Never import Pages. Ensure usability on desktop and narrow screens. Parent updates preserve the correct content scope.                      |
| Widget · `app/widgets`                                                  | Compose public Widgets, Workflows, and Features. Own local display state.                                                                                            | Show pending, rejected, and failed states separately per source. Delegate operation sequencing to Workflows.                                |
| Workflow · `app/workflows`                                              | Compose public Workflows, Features, and named query keys. Coordinate cross-Context steps and caches.                                                                 | No reverse dependency on Widgets. After interruption, reread committed results and retry only unfinished intents.                           |
| Query · `app/query`                                                     | Only Features and Workflows may use this layer to coalesce rereads by specified query keys, cancel pending reads before writes, and skip removed or replaced caches. | Import no other project modules. Callers determine business keys, impact, and reread timing.                                                |
| Feature · `app/features`                                                | Manage forms, queries, mutations, drafts, and source caches within one Feature. Access capabilities through named RPCs, HTTP contracts, or Browser Adapters.         | Never import other Features or higher composition layers. Verify success, rejection, rereads, and identity changes.                         |
| UI primitives · `shadcn`                                                | Provide generic interactions free of business semantics through props, events, and slots.                                                                            | Verify keyboard input, focus, accessibility, and narrow screens independently.                                                              |

- Every App composition layer may use shadcn, public client contracts, and named presentation utilities from `app/feedback` and `app/i18n`. `app/styles` manages global styles and design variables. Widgets, Workflows, and Features never depend directly on Router or Route modules.
- Access a Feature or its capabilities across layers through public entry points. Widget and Workflow `index.ts` files provide named re-exports only for their own capability. Workflows may import a Feature’s public `query-keys.ts`, which may import only types. Use named Layout, Entry, Context, and existing navigation entry points for shared layouts.
- Pages, Layouts, Widgets, and Workflows cannot bypass Features to call RPC or platforms directly. The workspace Shell exception allows only creating a QueryClient and mounting a Provider within the signed-in scope. See the next section for the two parent route exceptions. [UI architecture verification](../verification/ui-architecture.md)

<a id="頁面與導航"></a>

## Pages and navigation

[Vite](../../../vite.config.ts) uses Virtual File Routes to mount Pages, Layouts, and `/api` while excluding the `handlers` directory. The framework generates `routeTree.gen.ts`. [Start](../../../src/start.ts) applies CSRF middleware to Server Functions. Production uses `migratedServerFunctionId` to preserve existing RPC identifiers. When moving files, verify Route IDs, parents, URLs, and published calling conventions.

The Loaders for the [Project parent route](../../../src/interfaces/app/layouts/project/project-main.route.tsx) and [Repository parent route](../../../src/interfaces/app/layouts/repository/repository-main.route.tsx) may call only the public `read-public-container` query for their own resource. Authorized Features read private details. Path checks can confirm only these two sets of imports. Verify read-only behavior against the actual use cases.

<a id="儲存庫設定的依賴路徑"></a>

### Dependency paths for repository settings

The [settings page](../../../src/interfaces/app/pages/repository/repository-settings.route.tsx) uses one [role-based tab list](../../../src/interfaces/app/layouts/repository/repository-settings-panels.model.ts) to generate flat navigation and validate direct links. Each allowed entry appears once without requiring expansion. The page mounts only the selected feature. The URL’s `panel` value identifies a tab and grants no operation rights.

| Entry    | Existing `panel` value | Feature and source responsibilities                                                                                                                                                                                                |
| -------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Geofence | `geofence`             | [Location settings](../../../src/interfaces/app/features/repository/location/repository-address-settings.view.tsx) edit the attendance radius while retaining the confirmed center.                                                |
| Address  | `address`              | The same Feature edits addresses and coordinates. Both pages share the [Repository location contract](../../domain/repository.model.md#scope-18) and governance version.                                                           |
| Groups   | `integrations`         | [Group settings](../../../src/interfaces/app/features/interaction/group-binding/interaction-line-group-notifications.view.tsx) load multiple LINE bindings per resource, managed by [Account](../../domain/iam.model.md#scope-14). |

[Location writes](../../../src/interfaces/app/features/repository/repository/repository-write-repository.model.ts) and [group bindings](../../../src/contexts/communication/adapters/inbound/http/line/group-notifications/group-notifications.http.server.ts) use `PATCH /api/repos/{owner}/{repo}` and `/api/line/group-notifications` respectively. Both cross runtime boundaries through HTTP requests. Page composition neither adds cross-Context imports nor combines the operations into one transaction.

<a id="讀取快取與重讀"></a>

## Reads, caching, and rereads

Router owns URLs and search parameters. Sources own committed results. Query shares reads by identity, resource, eligibility generation, and normalized criteria. On switching or revocation, isolate old queries, delayed responses, and transient operations. Never present errors, unknown outcomes, or truncated results as confirmed empty results.

| Scenario                                                                         | Update source and lifecycle                                                                                                                                                                                                                                                                                                                            |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Repository View](../../design/repository/reactive-views/README.md)              | Use [`useRepository()`](../../../src/interfaces/app/features/repository/repository-use-repository.model.ts) to observe individual and paginated results and execute commands. Refresh each query key only once per batch. Stop initiating reads when the last active reader leaves. Hide stale data and management privileges when revalidation fails. |
| Changes across users                                                             | Reread under current authorization on page reentry, foregrounding, reconnection, or manual refresh. Idle pages have no real-time delivery guarantee. See the [implementation path](../../design/repository/reactive-views/paths.md#目前實作) for display time limits on protected repository content.                                                  |
| [Account access and personal achievements](../operations.md#firebase-用戶端協定) | Account access signals only prompt reauthorization. Personal achievements subscribe to the reader’s own collection. Keep these purposes separate. Neither may expand into client-side or server-side Repository `onSnapshot` subscriptions, fixed polling, or repeated long polling.                                                                   |

Check loading costs at startup and at the session, route, and interaction levels. Inspect actual modules loaded, bytes transferred, and query counts alongside chunk counts. [TanStack data flow](../stack/tanstack.md#原生資料流與生命週期) · [Loading boundaries](../../../src/interfaces/app/README.md#載入邊界)
