<a id="ui-架構驗收"></a>

# UI architecture verification

The [static dependency matrix](../architecture.md#靜態依賴), [responsibility and verification matrix](../architecture.md#職責與驗收矩陣), and AGENTS.md files at each layer define the rules. This page describes the checks and existing wiring to preserve.

<a id="覆蓋範圍與執行方式"></a>

## Coverage and execution

Use the resolved dependency graph and inspect source syntax to inventory `src/interfaces/shadcn`, `src/interfaces/app`, page Routes, and HTTP/RPC transport entry points. Identify potential violations by source directory, import direction, public entry point, external package, and call structure. Graphify adds symbol and call relationships, Repomix packages selected sources for comparison, and the TypeScript Native LSP confirms individual definitions and references.

| Rule                                     | Review obligations, including retired automation                                                                                                                                                        | Additional verification                                                                                       |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Base UI and domain isolation             | Reject cross-layer shadcn imports, native Node APIs, recognized platform SDKs, and TanStack data and routing packages.                                                                                  | Registry component granularity, keyboard behavior, and focus management.                                      |
| Domain capabilities and public contracts | Verify Feature ownership, public entry points across boundaries, Context contracts, server protections, and dependency cycles.                                                                          | Whether query keys reflect source visibility and components can be composed independently.                    |
| Cross-Context composition and flows      | Reject private imports, reverse dependencies, and direct Widget or Workflow dependencies on RPC or infrastructure. Widget checks also cover TanStack data package imports and direct Web Storage calls. | Whether operation order, partial success, retry identification, and cache updates match the actual resources. |
| Pages, shells, and routing               | Verify public entry points, route naming, and Router imports. Data package import checks for pages, layouts, and page routes cover aliases, namespaces, re-exports, and dynamic imports.                | Whether Loaders invoke queries, plus navigation, reload, back navigation, and shell accessibility.            |

Use the available checks below. The former architecture, bundle and browser suites are pending replacement. Review their criteria manually and record remaining gaps.

```sh
pnpm check:dependencies
pnpm check:contracts
pnpm typecheck
pnpm lint
pnpm build
```

Inspect production artifacts, dynamic imports and browser requests separately. Record measured coverage for each user journey.

<a id="保留接線與例外"></a>

## Wiring and exceptions to preserve

For cross-Context updates, identify who owns the data first, then who coordinates rereads. Arrows indicate usage.

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Shell["Workspace Shell"] --> Client["Create a login-scoped QueryClient and mount the Provider"]
    Layout["Project or Repository layout"] --> Feature["Named Feature entry point"]
    Widget["Widget composes authorized capabilities"] --> Feature
    Workflow["Workflow coordinates cross-Context updates"] --> Keys["Query keys exposed by the Feature"]
    Feature --> Query["Source queries and mutations"]
    Workflow -->|Select queries to refetch| Client
    Query --> Client
```

- The Workspace Shell static exception covers only the two named imports `QueryClient` and `QueryClientProvider`.
- Repository and Project layouts use named Features to read the required resource scope and display loading, denial, and retry states. App page and layout routes wire URLs and navigation.
- Transferring a repository can affect projections for both the original and destination Owners. For [post-transfer rereads](../../../src/interfaces/app/workflows/repository-changes/repository-changes-use-repository-change-refresh.model.ts), the Workflow selects the current user’s account, repository, project, content, and notification queries, then refreshes them by specific key. Verify that other identities and unrelated operations remain unaffected.
- Project and Repository parent Layouts currently import named public container query RPCs for read-only Loaders and access conditions. Direct App RPC imports outside Features are now errors until these consumers migrate to public Feature entries. Static boundary checks verify transport entry points and dependency direction. Confirm operation purpose through use cases and call sites.
- External UI, charting, and syntax display packages in the base UI are public registry dependencies. Named browser interfaces expose Firebase, LIFF, and maps to the source Features.

<a id="深度複查與退化防護"></a>

## In-depth review and regression prevention

- **Cross-Context coordination** — After changes to organization Repository access, the existing repository change Workflow coordinates updates to Project and the account directory. Widgets compose authorized capabilities.
- **Public entry points** — Widget and Workflow `index.ts` files may only re-export their own capabilities by name. Pure query key entry points may import only types. Negative architecture tests cover wildcard exports and re-exporting a Feature through another module. Workflows may use pure query keys that Features publish by name to avoid duplicating query strings or loading UI just to obtain keys.
- **Shared components and transports** — Shared components manage interaction primitives through the registry. They may retain compositions that need joint accessibility or interaction state management. Each HTTP and RPC entry point handles its own validation and transport responses. Bootstrap routes domain policies to source use cases. Existing public contracts and middleware support common wiring patterns.
