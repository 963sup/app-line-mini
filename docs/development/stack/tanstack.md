# TanStack

Apply Domain First, TanStack Native First and Firebase Native First within the existing [product alignment](../foundations/product-alignment.md) and source contracts. Prefer one data path per authorization scope and measure before optimizing.

First determine who owns the data, who can read it, when it needs updating, and when to release it. Reuse existing packages and public entry points. Merge queries or state only when inputs, authorization, returned projections, and lifecycles match.

<a id="專案可用的套件"></a>

## Packages available in the project

See `package.json` for direct dependencies. Check `pnpm-lock.yaml` and `pnpm list --depth 0` for actual versions. The following tables omit the `@tanstack/` prefix.

<a id="已接入應用程式"></a>

### Integrated into the application

| Product | Package         | Scope                                                                                                                                                              |
| ------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Router  | `react-router`  | The URL holds shareable searches, filters, location, and navigation history. Temporarily buffer text while typing and read submitted criteria from the route.      |
| Start   | `react-start`   | Server Functions and HTTP Routes validate their own transports and share source use cases. The server verifies identity and resource permissions.                  |
| Query   | `react-query`   | Centralize requests and keys with `queryOptions`. Use `select` for read-only transformations and Mutation for writes and retries.                                  |
| DB      | `react-db`      | Use Live Query for directly subscribed Firestore collections. An individual change signal triggers only a refetch of the original query.                           |
| Store   | `react-store`   | Public URL sharing uses an Atom to check synchronously whether the window is open, preventing repeated clicks before rerendering. Avoid duplicating remote caches. |
| AI      | `ai`            | The server identifies images in conversation media with `detectImageMimeType`. The existing Adapter handles inference, network requests, and timeouts.             |
| Form    | `react-form`    | The form owns unsubmitted fields, validation, and submission state. The use case response confirms the submission outcome.                                         |
| Virtual | `react-virtual` | Render Issues, Projects, and chat history by visible range and row height. Use source IDs or original chat positions for row identity.                             |

<a id="搜尋wiki-與圖表"></a>

### Search, Wiki, and charts

| Product   | Package         | Scope                                                                                                                                                                  |
| --------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pacer     | `react-pacer`   | Search debounces URL updates by 300 ms. Cancel pending work on direct submission, text composition start, or external URL changes. Query handles network cancellation. |
| Hotkeys   | `react-hotkeys` | The header handles Mod+K with `createHotkeyChordHandler`. The search form provides shortcut hints with `useFormatForAria`.                                             |
| Charts    | `charts`        | Insights and version Pulse compose charts on demand. Charts and readable tables share data and statistical definitions. Charts handle only visual mapping.             |
| Markdown  | `markdown`      | Share `RepositoryMarkdown`, load it on demand, and display plain text while waiting. Disable HTML and accept only HTTP and HTTPS links.                                |
| Highlight | `highlight`     | Share JS, TS, JSON, and Shell highlighters through the Markdown interface to avoid rebuilding parsers for each code block.                                             |

<a id="開發工具"></a>

### Development tools

| Product  | Package                                                                            | Scope                                                                                                                                                   |
| -------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CLI      | `cli`, `router-cli`                                                                | Run `pnpm exec tanstack --help` for commands available in this version. Start’s Vite plugin generates the route tree. Avoid running a second generator. |
| Oxfmt    | `oxfmt-config`                                                                     | [Code formatting](../standards/oxfmt.md) and Operation scaffolding share configuration.                                                                 |
| Intent   | `intent`                                                                           | Load skills for the installed version.                                                                                                                  |
| Oracles  | `oracles`, `fast-check`, `vitest`                                                  | Pinned exploration tools; run isolated probes and mutation checks under the [oracles-explore guide](../workflow/codex.md#oracles-explore).              |
| Devtools | `devtools-vite`, `react-devtools`, `react-router-devtools`, `react-query-devtools` | Load only during local development. Cross-check navigation, observers, and refetches in the Router and Query panels.                                    |

<a id="共用設定選用"></a>

### Selecting shared configurations

Choose configurations based on project commands and direct consumers. Trace origins with `pnpm why <package-name>` and confirm configuration loading at the project root. Preinstallation in Box, transitive dependencies, and `overrides` alone cannot establish usage.

- Oxfmt handles formatting and [Oxlint](../standards/oxlint.md) handles static rules. Keep their individual configurations and avoid the unmaintained `@tanstack/config`.
- `@tanstack/eslint-config` serves ESLint. Consider a second checking workflow only when a specific rule gap requires ESLint and duplicate diagnostics can be avoided.
- `@tanstack/publish-config` handles package versions, tags, npm publishing, and GitHub Releases. This private application already has entry points for Vercel deployment and LINE Rich Menu synchronization and needs no npm publishing tools.

<a id="框架已帶入的工具"></a>

### Tools included by the framework

Direct imports, framework usage, and permission to load Intent skills are independent. Keep direct dependencies for actual application or build imports and documented on-demand development tools. Do not infer that a CLI or exploration dependency is unused from the absence of production imports. Use existing Intent sources for read-only skills. The three Oracles exploration dependencies are explicit Knip exceptions while exploration files remain isolated; review these exceptions when the test architecture changes. Do not remove them solely on a static unused-dependency finding.

| Tool                              | Current entry point                                                                                   | When to use directly                                                                                                                                                                                                                   |
| --------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@tanstack/router-plugin`         | Vite loads `tanstackStart()`, and Start already integrates the router plugin.                         | Use when a standalone Router app must register its own Vite plugin. For existing route generation problems, inspect Start configuration and route sources first to avoid generating the same tree twice.                               |
| `@tanstack/virtual-file-routes`   | Router Generator uses Virtual File Routes to mount named Pages and Layouts and HTTP Directory Routes. | Use to compose route subtrees in configuration or decouple URL structure from physical directories. Use React Virtual for list scrolling.                                                                                              |
| `@tanstack/devtools-event-client` | Devtools includes the event client. Router and Query each use their native panels here.               | Use when the application needs to send events to a custom panel. To observe the order of mutation success and query invalidation, for example, send operation names, stages, and correlation IDs. Exclude form bodies and credentials. |
| `@tanstack/hotkeys`               | React Hotkeys includes the core.                                                                      | React components use the React adapter for shortcuts. Consider the core entry point when modules outside the framework need to manage shortcut registration directly.                                                                  |

[Vite build entry point](../../../vite.config.ts) · [Router Devtools](../../../src/interfaces/app/layouts/document/document-tanstack-devtools.view.tsx) · [Query Devtools](../../../src/interfaces/app/layouts/mini-app/mini-app-shell.layout.tsx)

## Intent

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A["Run pnpm exec intent list at the root"] --> B{"Applicable skill available?"}
    B -->|Yes| C["Run pnpm exec intent load package#skill for the most specific skill"] --> D["Verify skill version, package exports, and project entry points"]
    B -->|Missing dependency| E["Record the missing dependency"]
```

For `@tanstack/start-client-core`, use `start-core/server-functions` for Server Functions and `start-core/server-routes` for external HTTP. Use `pnpm exec intent install --dry-run` to preview the official dynamic loading guidance and `pnpm exec intent install` to refresh its managed block in AGENTS.md. Preserve the existing allowlist. Dynamic discovery avoids maintaining a second static skill inventory.

<a id="實際技能載入與證據"></a>

### Loading skills and collecting evidence

Load the matching pinned package skill when changing unfamiliar APIs, connecting layers, or handling version differences. For familiar local operations, inspect types and call sites directly. Recheck after package upgrades. Use the Intent inventory for discovery and read skill content on demand through the CLI.

<a id="按工作找技能"></a>

### Finding skills by task

The `intent.skills` field in `package.json` lists permitted package sources. Each source can provide multiple skills. Consult `skills[].use` from `pnpm exec intent list --json` for the full list and intended uses as needed. See [source configuration](../../../package.json).

| Development issue                                                        | Skill ID to load                                                                             |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Search criteria disappear on back navigation or filters cannot be shared | `@tanstack/router-core#router-core/search-params`                                            |
| Route preload and the view each issue a query                            | `@tanstack/react-router#compositions/router-query`                                           |
| A collection updates but the list stays unchanged                        | `@tanstack/react-db#react-db`, `@tanstack/db#db-core/live-queries`                           |
| Pulse axes or labels look wrong on mobile                                | Check responsive SVG in TanStack Charts, tick spacing, and UTC dates in the same data table. |
| Wiki previews need Markdown and code blocks                              | `@tanstack/markdown#react-rendering`, `@tanstack/highlight#integrate-markdown-pipelines`     |
| Add in-page shortcuts or a custom debugging panel                        | `@tanstack/react-hotkeys#react-hotkeys`, `@tanstack/devtools#devtools-plugin-panel`          |

If no skill matches, inspect the pinned package’s exports and types first, then official documentation for the same major version. Use the project CLI without a global installation. Follow the [official Table v8 guide](https://tanstack.com/table/v8/docs/introduction) for row models and expansion APIs.

```sh
pnpm exec tanstack libraries --json
pnpm exec tanstack search-docs "server functions" --library start --json
```

Skill metadata can lag installed APIs. For example, the bundled Devtools Vite skill lists Vite 6/7, while the installed 0.8.7 package declares Vite 6/7/8 peer support. Verify the package manifest, exports and actual execution before deciding compatibility; peer support alone is not runtime evidence.

After changing packages, confirm their sources and actual versions before editing `intent.skills`. Run `pnpm exec intent list --json` to verify IDs and load one affected skill as a check. Use the lockfile to verify installation and the Intent list to verify visibility.

## TanStack Source MCP

First verify versions in the [lockfile](../../../pnpm-lock.yaml), then consult installed packages and [Intent](#intent). To inspect upstream implementation, [enable MCP on demand](../workflow/codex.md#mcp-按需啟用) with `codex -c 'mcp_servers.tanstack-source.enabled=true'`. The connection requires valid Source authorization.

1. Check the MCP service’s current `tools/list` for available tools and fields. Include the package name, actual version, and public API in the query. For example, check how `createServerFn` middleware runs in `@tanstack/react-start`.
2. Check the returned source path and version or commit. If the response omits the version or the session requires sign-in, first inspect the pinned package’s src, exports, and types. Supplement this with TanStack CLI or the matching release tag.
3. Check call sites in this repository and choose the appropriate type checks or workflow verification in the next section.

<a id="原生資料流與生命週期"></a>

## Native data flow and lifecycle

After sign-in, the Project sidebar loads details based on expansion state. List summaries always use an independent projection.

<a id="diagram-02"></a>

```mermaid
flowchart TD
    List["Sidebar loads the summaryOnly list"] --> Open{"Project expanded?"}
    Open -->|No| Summary["Read summaries only and skip Items, Views, and Repository Links"]
    Open -->|Yes| Current{"Is this the project on the current detail page?"}
    Current -->|Yes| Observe["Observe the same detail query key as the Layout"]
    Current -->|No| Fetch["Read details for this project alone"]
    Observe --> Close["Release the sidebar observer on collapse"]
    Fetch --> Close
    Close --> Summary
```

1. **Define each read once.** Share a key and request function for the same user, Owner, resource, filters, and projection. Pass `AbortSignal` through. For example, the check-in button and activity list share `activityListOptions` while distinguishing personal filters, specific sessions, and unfiltered lists.
2. **Distinguish initiators from observers.** The personal points page initiates the wallet list query. The header observes the same key only when it needs the default issuer. Organization and enterprise modes skip personal wallet queries. Manage balances and paginated ledgers separately because their responses differ.
3. **Write each state once.** Actions and version control use Mutation’s `isPending`, `isError`, and `variables` to resend the same unconfirmed request with its original requestId. Display business rejections according to the response. When data such as location is added immediately before sending, retain the actual payload. Isolate drafts and retry state when changing identities or resources.
4. **Start with existing projections.** Components compute only presentation differences. Preserve source semantics for real-time subscriptions, merging updates across sources, and handling revocation. Avoid hiding duplicate reads by extending cache lifetimes.

| Scope              | Current composition and trade-offs                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Router × Query     | Public summary Loaders for Repository and Project call named GET Server Functions directly and forward the abort signal to display summaries for guests or when private details are unavailable. Router owns public summaries. Owner Projects and the sidebar share the list projection.                                                                                                                                                                                                                                                                                                                                                                       |
| Private Query      | The authenticated user’s workspace creates the QueryClient. Keep `gcTime: 0` and the default `staleTime: 0`. Rely on shared active queries, source invalidation, and refetching. Private Loader preloading requires an established identity, a safely reusable QueryClient, and identical Query options.                                                                                                                                                                                                                                                                                                                                                       |
| Access signals     | Subscribe to personal access changes with the Actor. Mount and unmount selected organization or enterprise signals independently. Explicit and default selection of the same person share a key. Process only server-confirmed signals. [Reset related queries on revocation](../../../src/interfaces/app/workflows/account-selection/account-selection-update-account-resource-queries.model.ts). When eligibility changes, cancel outstanding reads for that identity before active queries recheck permissions. The resource sidebar’s Repository Directory supplies shared data first. Lazy-load Sidebar interactions through a named Feature entry point. |
| Repository × Query | The [shared entry point](../../../src/interfaces/app/features/repository/repository-use-repository.model.ts) manages observation and refocusing. Target invalidation according to the [design](../../design/repository/reactive-views/README.md).                                                                                                                                                                                                                                                                                                                                                                                                              |
| Firebase × DB      | Start Live Query for personal achievements based on the actual reader. Personal and organization Repository directories share a named Query. Retrieve confirmed server results for Issue templates on demand. IAM still manages independent account access signals.                                                                                                                                                                                                                                                                                                                                                                                            |
| Start              | HTTP and RPC each handle their own trust boundary before invoking the same business use case. Operations retain `private, no-store` middleware and named public contracts. Pass new schemas directly to the Standard Schema validator. Before migrating existing `v.parse` calls, compare rejection, transformation, transport error, and session semantics.                                                                                                                                                                                                                                                                                                   |
| Form × Valibot     | For Project View, Form validates drafts with the public `viewFields` Standard Schema. Submit raw fields for normalization by the server contract. The Issue creation form owns drafts and retry identifiers. Input changes update only the form.                                                                                                                                                                                                                                                                                                                                                                                                               |
| Virtual lists      | The Issue view query provides order and counts. The list manages expansion by Issue ID and delegates rendering to a separate Virtual component. Scrolling and measurement update rows only. Process expanded-height ResizeObserver callbacks in animation frames. Project shares filtering and sorting through `selectProjectItems`. Virtual retains measurements by Item ID. Chat import filters original transcript indices directly. Issues and Projects both retain full-list mode.                                                                                                                                                                        |

**Collection lifetime.** TanStack Query and DB use different GC semantics. Query uses `gcTime: 0` for immediate inactive-cache collection. In the installed DB RC, a nonpositive GC delay disables cleanup; use a positive near-zero delay (1 ms) for the Firestore collection so the final observer releases the listener. Query owns the collection identity, not its rows. Verify shared subscription, final unsubscribe, re-acquisition, cache/pending-write rejection and authoritative rebuild against the installed version. See [Firebase integration](../integrations/firebase.md). A synthetic transport probe does not establish Emulator Rules or browser behavior.

Enable `TANSTACK_DEVTOOLS=1` in local Vite development to observe Router and the signed-in workspace’s Query panel together. Inspect matches, navigation, and Loaders in Router and keys, observers, fetches, and mutations in Query. Trace Live Query and Firebase connections through the browser’s Network panel, the Emulator, and collection state. Compare actual Listen and cancellation timing before and after subscription changes. Use synthetic accounts and data. Check that production builds exclude Devtools.

<a id="從需求走到驗收"></a>

## From requirements to verification

**Searching, expanding, and editing Issues.** Router owns bookmarkable criteria. The source view query selects, counts and sorts Issues; Virtual limits mounted rows and Form owns drafts. Verify filtered navigation, expansion, full-list mode and command outcomes. [View query](../../../src/contexts/collaboration/domain/repository-issue-select-issue-view.service.ts) · [Data entry point](../../../src/interfaces/app/features/repository/sources/repository-issue-requests.model.ts)

**Pulse date ranges and charts.** Verify source authorization and UTC aggregation, distinguish event counts from distinct Issues, and compare chart values with the underlying data. [Pulse entry point](../../../src/contexts/collaboration/adapters/inbound/functions/repository/pulse/read-pulse.functions.ts) · [Chart](../../../src/interfaces/app/features/repository/pulse/repository-pulse-chart.view.tsx)

**Reading data for a new feature.** Identify the owner and existing read contract first. Repository follows the demand-driven standard; persistent listeners are prohibited. Other features use only [registered client protocols](../operations.md#firebase-用戶端協定). Verify identity switches, revocation and failures through the actual entry point.

<a id="在專案根目錄驗證"></a>

### Verification from the project root

Use the current [verification entry points](../workflow/pnpm.md#驗收入口). The former automated test suites and CI regression gate are absent pending redesign; do not invoke retired scripts or claim their coverage. Select applicable checks from `pnpm typecheck`, `pnpm lint`, `pnpm check:contracts`, `pnpm check:dependencies` and `pnpm build`. Inspect client artifacts after routing or serialization changes. Use isolated browser or Emulator probes and [oracles-explore](../workflow/codex.md#oracles-explore) for focused behavior evidence; they do not replace a regression suite.

For dependency changes, verify the frozen install, actual peer versions, affected Intent skill loading and `pnpm exec knip --dependencies --no-progress`. For Devtools changes, verify development configuration with the flag enabled and production exclusion separately.

<a id="效能改善的取證"></a>

## Evidence for performance improvements

Locate bottlenecks using production user journeys. First record a fixed commit, synthetic dataset size, identity, and resource scope. Use the browser’s Network panel or Playwright to measure request counts and load times for the same production RPC. Inspect Firestore queries and reads in the Emulator or an isolated environment. Compare identical datasets under matching cold and warm load conditions. Never infer actual billable Firestore reads from request counts. Record P50, P95, bundle size, and subscription counts as needed. Mark unmeasured items as unverified.

- Router — Use native intent preload only when Loader and BeforeLoad can safely rerun and benefits justify the cost. Avoid global preloading of expensive or private data. Private preloading requires an established identity and the same QueryClient and must respect source authorization.
- Query — Distinguish lists, summaries, and details with named projections and complete keys. All views consuming the same projection share options. Mount detail observers only as needed. When the current Layout already reads details, the sidebar only observes. Target invalidation by mutation impact. Preserve revocation and cancellation mechanisms and avoid relaxing private cache policies globally.
- Start — Use named Server Functions within the app and named Server Routes for external HTTP. Resource URLs and methods describe external contracts. REST naming alone demonstrates no performance gain. Both entry points share use cases without calling each other. Check consumers before changing published contracts.
- Firebase and DB — Narrow projections and authorization scope before considering batching, cursors, indexes, or incremental collections. Avoid preloading entire collections before the client needs them. Base Table, Virtual, and lazy-loading decisions on actual row counts and bundle evidence.

For the Projects sidebar, require summary-only initial reads, a single-project detail read on expansion, shared detail observation for identical scope, and observer release on collapse. These are acceptance criteria, not a claim that the retired browser tests still run.

<a id="接線規格"></a>

## Integration specifications

- Check Router for URLs, search parameters, and page loading. Page routes belong to `src/interfaces/app/pages/` and `src/interfaces/app/layouts/`. HTTP routes reside in `src/interfaces/routes/api/`. Vite combines named Pages and Layouts with HTTP Directory Routes through Virtual File Routes, sharing `src/interfaces/routes/__root.tsx` as the root. Route scanning excludes Server Functions. The Vite plugin generates the route tree. Check Start Server Functions for in-app use case calls and Server Routes for external HTTP contracts. Trace middleware, inbound Adapters, and use cases to verify Session, inputs, and resource authorization.
- Trace collection subscriptions through Firestore Snapshot, DB collections, and Live Query. For signal-driven views, check listener scope, version, and refetches of the original Query. Verify collection identity, initial loading, and subscription release timing. For unsubscribed queries, trace Query keys, providers, and invalidation conditions after updates. On sign-in, account switching, or revocation, verify that old data stays within its original query scope.
- Check Form for field state and validation. After submission, verify the result against the use case contract and actual data source. Share one data path per query scope. Trace updates using the [application guide](../../../src/interfaces/app/README.md#mini-app-帳戶與查詢) and source Context.
- Verify through production routes or server entry points. Cover direct access, reloads, denials, and applicable failure recovery. Check the production build and client bundle after changes to routing, data loading, or serialization boundaries.

[Intent and package configuration](../../../package.json) · [Vite integration](../../../vite.config.ts) · [App guide](../../../src/interfaces/app/README.md) · [TanStack Intent](https://github.com/TanStack/intent) · [Official Router and Start repository](https://github.com/TanStack/router) · [DB](https://github.com/TanStack/db) · [Query](https://github.com/TanStack/query) · [Form](https://github.com/TanStack/form)
