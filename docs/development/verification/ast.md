<a id="ast-架構檢查"></a>

# AST architecture checks

Run `pnpm check:dependencies` for resolved imports and `pnpm check:contracts` for Operation wiring and inventory. Run `pnpm check:api-docs` for HTTP catalog changes. See [current coverage](../workflow/pnpm.md#驗收入口).

For outbound services apply the [ownership table](../../../src/infrastructure/README.md#outbound-provider-boundary). The dependency gate checks resolved paths including type imports. For OpenAI it rejects private entry imports and all direct Context imports, including types. Review task instructions, imported symbols, business validation and duplicate failure mapping in the diff. A passing graph alone does not prove semantic ownership.

The former architecture runner is retired. The detailed checks below describe review obligations and historical detection methods. Verify each applicable property directly or report it as unverified.

The root dependency-cruiser configuration defines permitted imports, public entry points and cycle exceptions. Inspect aliases, dynamic calls, type boundaries and transaction behavior separately.

Architecture checks verify dependency direction for public contracts and Ports. Transports must never bypass Bootstrap through Context use cases or persistence entry points. Pure contracts and Ports cannot import use cases, orchestration services, or use case entry points. After the native compiler emits declarations, the checks recursively inspect public signatures, including Operation Schemas and named entry points.

Use source review and syntax analysis for properties the module graph cannot distinguish. These include type versus runtime imports, transitive loading boundaries, aggregate dependencies across Contexts, Firestore collection ownership, transactions, query keys, and operation wiring. Run `pnpm typecheck` for project type checking. Verify compiler and dependency analyzer versions against `package.json` and the [lockfile](../../../pnpm-lock.yaml). Recheck compatibility and dependency graph coverage on upgrades.

Only the [shared executor](../../../src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts) may open native Firestore transactions. Inspect SDK receivers, named aliases, and namespace references to prevent Bootstrap from opening transactions directly or creating transaction scopes. Bootstrap also cannot read or write collections or documents directly or perform native transaction reads or writes via existing document references, even when collection paths cannot be resolved. The checks still recognize the ReturnType of named Admin Providers (including type imports) and literal member names or destructuring keys on transaction scopes (including computed string literals) as native receivers.

Across Bootstrap and all of `src/contexts/*/adapters`, use TypeScript Native to trace transaction symbols and callback parameters. Wiring cannot obtain native transactions through aliases, re-exports, or contextual inference. For dynamically generated or type-erased JavaScript, inspect actual callers and transaction tests.

<a id="組裝與通道的領域邊界"></a>

## Domain boundaries for composition and channels

Bootstrap and `src/contexts/*/adapters` may pass public source types and capabilities. They cannot execute Domain functions, construct domain objects, or process templates with domain functions. Application invokes source rules. Channels retain technical format checks. Verify separately against the [responsibility matrix](../architecture.md#權責與驗收) and source tests that persistence implementations apply source conditions within the same transaction.

The architecture check asked TypeScript Native where call signatures are declared. This covers public contract aliases, re-exports, typed dynamic imports, built-in call/apply, and callback parameters explicitly declared by standard library methods (including second parameters and nullable callbacks). CommonJS require erases types, so use typed imports to access public Domain functions. Storing functions in generic containers, injecting named Ports, and using local functions with the same name do not count as direct calls. Transaction checks recursively trace anonymous object fields and union types to prevent nested dependencies from exposing native transactions. For custom higher-order functions and type-erased callbacks, trace the actual executor.

During review, trace rejections, versions, and commit results back to their source. Compare duplicate handwritten conditions, type erasure, indirect calls across callbacks, and the timing of external effects against source contracts and production entry-point tests. Passing static checks alone cannot prove that every business decision belongs to its current owner.

<a id="既有例外與圖表核對"></a>

## Existing exceptions and diagram checks

Layout imports of `QueryClient` and `QueryClientProvider` are permitted for provider composition only; Workflows may import `QueryClient` and `useQueryClient` for coordination. Pages and Widgets cannot import React Query directly. App RPC belongs only to Features; the former Project and Repository parent Layout Loader RPC allowances are retired and their existing edges remain visible until migrated. Trace callers to confirm that Loaders are read-only. Even if a Workflow uses a valid Feature entry point, check that the Feature owns local queries and mutations. Bootstrap direct provider SDK imports, including types, are errors; named Integration or Adapter entries supply clients. Core permits relative imports within Core and Valibot only at the existing structural-schema file; Oxlint detects selected recognizable effect globals and properties. These checks do not prove purity or detect all indirect and dynamic calls.

For diagram identity and catalog drift, follow [diagram verification](../tooling/mermaid.md#verification). Review architecture edges against actual dependencies.

<a id="指令繼承與文件驗證"></a>

## Instruction inheritance and documentation validation

The instruction chain selected the local override or permanent rules at each level and counted UTF-8 bytes including separators, up to 32 KiB. The root, src, each source layer, Contexts, and designated Adapters must retain permanent rules. Temporary overrides must explain the migration purpose and include “移除條件” or “Removal condition”. When permanent guidance exists at the same level, link directly to it and require continued compliance. Blank overrides are prohibited. Permanent rules must include MUST or MUST NOT. Check each chain for duplicate mandatory clauses. Sibling directories do not inherit from one another. Inspect local Markdown links, headings and cycles that lead back to rules through other documents. Review semantic conflicts, duplicate authorities, and removal timing at each level.

<a id="程式碼精簡分析"></a>

## Code cleanup analysis

- `pnpm analyze:knip` generates i18n modules, then checks for unused files, exports, types, and dependencies. Run it from the project root. Explicit Playwright entry points avoid loading configurations that require the Emulator.
  - The [Knip configuration](../../../knip.json) names real framework, worker, tooling and test entry points. Playwright tests and their configuration are explicit entries; Knip does not evaluate the emulator-only Playwright configuration. Dependency analysis also includes CSS imports. The root importer retains its existing checks. Knip also analyzes the independent Oracle lint and Playwright Skill importers; the Skill’s documented helper entry point is consumed by generated external scripts, so its entry exports are public to those scripts while unused internal files and dependencies remain checked.
  - Trace actual consumers of Context APIs, RPCs and Bootstrap composition files. Knip treats the retained shadcn registry as library entries so it can check dependencies even for components the app has yet to use. Only registry exports and types are excluded from unused symbol checks. [Public Context contracts](../../../src/contexts/README.md#公開入口), [public Bootstrap entry points](../../../src/bootstrap/README.md#公開入口), [registered IAM and Repository server contracts](../operations.md), [LINE protocols and administration tools](../../../src/infrastructure/integrations/line/README.md), and the [shadcn component library](../../../src/interfaces/shadcn/README.md) have distinct retention requirements. A reported unused export is a candidate, not permission to delete a published contract. Entry exports are checked. The framework loaders consume the default exports of the Start server, Playwright and Oracle configurations.
  - The [Inlang configuration](../../../project.inlang/settings.json) loads `@inlang/plugin-message-format`. Developers run `ast-grep`, [TanStack CLI, Router CLI, and Intent](../stack/tanstack.md), and [skills](../workflow/codex.md#外部文件技能與來源封裝) manually. `cloudflared` is an externally installed tunnel tool. These named exceptions apply only to the corresponding tools. Remove each exception when retiring its tool.
- `pnpm analyze:duplication` scans `src/interfaces/app` using `.jscpd.json`, with minimum thresholds of 5 lines and 50 tokens. It excludes generated code and writes JSON reports to `.data/governance/jscpd/`.
- Treat findings as refactoring candidates. Before removing or consolidating code, verify public contracts, dynamic entry points, source ownership, tests, and loading semantics.

<a id="ast-grep-語法搜尋"></a>

## Syntax searches with ast-grep

Use the pinned `@ast-grep/cli` to identify candidate imports, calls, and JSX structures. Validate patterns against known positive examples before expanding the search. Tree-sitter cannot establish actual symbol identity. Use the LSP to resolve name collisions, aliases, and indirection. For zero matches, check the language, pattern, and ignored paths first. Check positive and negative examples before bulk edits and review the complete diff afterward.

```sh
pnpm exec ast-grep run --lang typescript -p 'createServerFn($$$ARGS)' src/contexts
```

Single quotes preserve metavariables. Use tsx for TSX and `--debug-query=pattern` to investigate parsing. Run existing YAML rules with `pnpm exec ast-grep scan --rule path/to/rule.yml src`. Diagnose installation issues with `pnpm exec ast-grep --version`. Follow the [pnpm policy](../workflow/pnpm.md) for postinstall. See the [official CLI reference](https://ast-grep.github.io/reference/cli/run.html).

<a id="從診斷追到來源"></a>

## Tracing diagnostics back to the source

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Fail{"Which check failed?"}
    Fail -->|i18n:compile| Messages["Check messages and current generated artifacts"]
    Fail -->|check:dependencies| Evidence{"What evidence do you need?"}
    Fail -->|check:contracts| Contract["Compare operation contracts, Adapters, and inventory"]
    Evidence -->|Dependency direction| Graph["Inspect dependency-cruiser resolution results"]
    Evidence -->|Syntax and symbols| AST["Inspect the AST and resolve symbols with the LSP as needed"]
    Evidence -->|Runtime authorization| Runtime["Verify dispatch, authorization, transactions, and concurrency through production entry points"]
```

- Inspect imports, re-exports, calls, and wiring at the file and location in the failure message. Trace the production entry point to the use case or Adapter. Consult the [root guidance](../architecture.md) for ownership and permitted dependencies.
- Naming checks cover value exports from Context Commands, Queries, input modules, and internal Composition. Check business terms against the source Context’s [naming rules](../../../src/contexts/README.md#命名規範).
- Trace resolved imports from consumers to providers, then inspect the source symbols and Context collection inventories. See [graph comparison](../tooling/graphify.md#有向業務架構視圖).
- [Syntax searches with ast-grep](#ast-grep-語法搜尋) · [LSP receiver and import resolution](../tooling/typescript-native-lsp.md) · [Isolated testing](../integrations/firebase.md)

Fix dependencies or ownership at the source. Exercise both allowed and rejected cases when changing rules. Record any checks that have no executable replacement.

Architecture verification entry point · [Vite version](../stack/vite.md) · [Vite 8.4.1 exports](https://github.com/vitejs/vite/blob/v8.4.1/packages/vite/src/node/index.ts)

## Infrastructure dependency checks

Use the [infrastructure standard](../../../src/infrastructure/README.md#infrastructure-standard) and the root dependency-cruiser configuration. In an isolated snapshot, test a type-only Context import from a new provider, a sibling provider re-export, a worker importing configuration, persistence calling a delivery client and messaging importing source storage. Each must fail for its named rule. Restore the fixtures and require the original graph to pass. Check both resolution and source ownership when moving an admitted path. Do not broaden exclusions to clear an error.
