<a id="typescript-7-原生語意化開發native-semantic-development"></a>

# Native semantic development with TypeScript 7

Use the project’s pinned native TypeScript compiler, language server, and APIs to locate relevant code based on business intent, source contracts, and actual consumers. This supports feature development, bug fixes, code review, dependency analysis, and deterministic refactoring. Tools gather evidence and apply edits. They do not define business requirements, architectural authority, or completion criteria.

This guide extends the [foundational models](../foundations/foundational-models.md) and [Codex development practices](../workflow/codex.md#根因與漸進精簡) without prescribing another fixed workflow. Follow the applicable AGENTS.md files, source Context, [current architecture](../architecture.md), and public contracts. Use the [pnpm guide](../workflow/pnpm.md#驗收入口) for verification.

<a id="從業務語意推導實作"></a>

## Deriving implementation from business semantics

Make decisions in this order — Business → Architecture → Technology → Verification. Use first principles, KISS, YAGNI, DRY, Occam's Razor, 80/20, Native First, and Single Source of Truth to identify necessary behavior and implementation. Prioritize removing unnecessary mechanisms, reusing existing capabilities, consolidating equivalent semantics, and simplifying required implementations. Add components only for verifiable needs.

For business tasks, locate the authority through the [Operation inventory](../operations.md), [Domain Map](../../../src/contexts/domain-map.md), and [source Context](../../../src/contexts/README.md). Check the seven dimensions of business operations where applicable.

- Actor — Who acts? How is a trusted identity established?
- Resource — Which resource is involved? What are its stable identifier, owner, and scope?
- Action — Which named action runs? Is it a query or a mutation?
- Authorization — Is the actor eligible to perform the action on this resource?
- Policy — Does the action satisfy the source’s business rules, invariants, and preconditions?
- State — How does the system present or change state on success, denial, conflict, or uncertain outcomes?
- Event — What fact has been established? Does it require independent consumers or delivery?

Base decisions on the [seven dimensions of business operations](../foundations/foundational-models.md#business-model七項業務操作語意) and [use case verification](../verification/use-case-semantics.md). These dimensions do not prescribe fixed objects, types, classes, files, or architectural layers. Avoid inventing business operations for purely technical or presentation tasks. Derive responsibilities, public contracts, dependencies, and consistency boundaries from business ownership and invariants, then trace actual callers to the implementation.

Semantic consistency allows differences in code structure. Before consolidating implementations, compare types, inputs, outputs, ownership, trust boundaries, authorization, policies, state transitions, error semantics, transactions, retries, lifecycles, loading boundaries, side effects, and public compatibility. Keep one authoritative definition for each piece of business knowledge. Structural similarity alone does not justify merging independent behaviors from different sources.

<a id="鎖定版本與原生能力"></a>

## Pinned versions and native capabilities

Verify versions against [package.json](../../../package.json), the lockfile, and the actual installation. The current the pinned TypeScript 7 release provides a native LSP, Compiler API, AST, Type Guards, and Factory. No additional TypeScript installation, dedicated cloud Snapshot, or global toolchain is required. When you need an executable environment, follow [environment setup](../workflow/pnpm.md#新工作階段的環境準備) to use an isolated worktree with pinned dependencies.

Run these checks from the repository root.

```sh
node --version
pnpm --version
pnpm exec tsc --version
node -p 'JSON.stringify(require("typescript/package.json").exports, null, 2)'
```

the pinned TypeScript 7 release provides the following capabilities and entry points.

- LSP — Run `pnpm exec tsc --lsp --stdio` for symbols, types, definitions, references, diagnostics, and supported semantic edits through typescript-go.
- Synchronous Compiler API — Use `typescript/sync` to access the AST, symbols, types, diagnostics, and program information through the project and type checker.
- Asynchronous Compiler API — Use `typescript/async` for tools requiring asynchronous integration. Confirm available methods against this version’s declarations and actual calls. Avoid creating a separate service for it.
- AST — `typescript/ast` provides SyntaxKind, node information, and traversal.
- Type Guards — `typescript/ast/is` precisely identifies nodes such as declarations, expressions, imports, re-exports, and strings.
- Factory — `typescript/ast/factory` creates or updates syntax nodes.
- Scanner and Visitor — Choose `typescript/ast/scanner` or `typescript/ast/visitor` according to syntax scanning or traversal needs.

The `unstable` label indicates that API compatibility may change. On upgrades, recheck actual exports, bundled type declarations, and a minimal runnable example. Avoid assuming API paths or method signatures from other versions apply. Run Node, pnpm, and the project’s TypeScript in the same worktree environment. Editor diagnostics alone cannot replace formal verification.

<a id="語意優先的工具選擇"></a>

## Choosing tools by semantic precision

Semantic → Structural → Textual ranks evidence and editing precision. Tasks need only the simplest tool that provides sufficient evidence.

- For known strings, paths, Operation IDs, configuration keys, or documentation locations, search with `rg`, `git grep`, or similar tools. A text match alone cannot establish a symbol reference.
- Prefer the Native LSP for symbols sharing names, aliases, definitions, types, references, renames, and cross-file impact.
- Use the native Compiler API for project-wide symbols, types, assignability, AST analysis, and recurring patterns. Use AST Type Guards for precise syntax classification.
- Use LSP WorkspaceEdit for safely repeatable cross-file changes. Where it falls short, use an AST Factory or codemod with explicit nodes and preconditions, preserving unrelated source text.
- Use the existing [ast-grep](../verification/ast.md#ast-grep-語法搜尋) for simple local syntax candidates. Use [Graphify](graphify.md) only when relationships across domains are unclear, then verify with the current worktree’s LSP or Compiler API.
- Prefer temporary commands or scripts for one-off analysis. Keep analysis tools, symbol indexes, RC packages, and general refactoring frameworks out of product dependencies. Evaluate third-party tools only if existing capabilities fall short.

Do not rely on regular expressions or text replacement to determine syntax or semantics. Avoid indiscriminate repository-wide replacements involving symbols, types, scope, or syntax structures.

<a id="native-lsp符號型別與引用"></a>

## Native LSP for symbols, types, and references

[Open the full guide](typescript-native/lsp.md).

<a id="compiler-apiast-與-factory"></a>

## Compiler API, AST, and Factory

[Open the full guide](typescript-native/ast-api.md).

<a id="確定性修改與語意收斂"></a>

## Deterministic edits and semantic consolidation

[Open the full guide](typescript-native/refactoring.md).

<a id="批量更名具名函式"></a>

[Batch renaming named functions](typescript-native/refactoring.md#批量更名具名函式)

<a id="驗證取捨與交付"></a>

## Verification, trade-offs, and delivery

Use the [pnpm verification entry points](../workflow/pnpm.md#驗收入口) and impact scope to select the smallest sufficient set of independent evidence. Avoid creating another permanent verification workflow.

- Types and symbols — Run `pnpm typecheck` and verify affected definitions, types, and references through actual LSP or Compiler API queries.
- Structure and public contracts — Run `pnpm check:dependencies`, `pnpm check:contracts` and, for HTTP, `pnpm check:api-docs`. Use the [architecture checklist](../verification/ast.md) for semantic review.
- Code quality — Run applicable lint checks, `pnpm format:write`, `pnpm format:check`, and `git diff --check`. Review the Git diff and select targeted tests by file when needed.
- Runtime and business behavior — Follow [use case verification](../verification/use-case-semantics.md) for authorization, rejection, rereads, concurrency, retries and side effects. Report unavailable checks.
- UI and loading — Run `pnpm build` and follow the [Vite guide](../stack/vite.md#建置與驗收) to inspect artifacts and measure actual loading costs.

On failure, reproduce the baseline in the same environment under the same verification conditions. Distinguish existing defects, environment problems, and regressions introduced by the change. Never mask failures by relaxing types, authorization, or bundle budgets, disabling checks, or weakening tests. When expectations demonstrably diverge from source contracts, correct the faulty expectations and verify the original behavior. The current implementation’s output alone cannot determine correctness.

For example, consolidation of [RepositorySectionLayout](../../../src/interfaces/app/layouts/repository/repository-section.layout.tsx) used the native TypeScript 7.0.2 LSP and AST to confirm equivalent responsibilities across two wrappers and identify all consumers. In the same round, merging Issues view modules reduced file counts but caused a home page bundle budget regression, so the original loading boundaries were retained. This historical decision provides no verification evidence for the current worktree. See the [actual change](https://github.com/963sup/app-line-mini/commit/60a04b7728c8f109dc647d4bd2794763fa8326f5).

For delivery, follow the [Codex guide](../workflow/codex.md#工作資源與收尾) to record the baseline, change scope, key semantic decisions, supporting evidence, commands and exit codes, unverified areas, and blockers. For repository-wide reviews, also report actual file and Context coverage, parts excluded from analysis, and comparisons of files, code, duplicated responsibilities, and dependencies using consistent scope and measures. Candidate counts and LOC alone cannot establish completion. Fix changes that fail verification or retain the original implementation. Deliver within authorization and clean up temporary resources you own.

[Project TypeScript configuration](../../../tsconfig.json) · [Microsoft native implementation](https://github.com/microsoft/typescript-go) · [Language Server Protocol](https://microsoft.github.io/language-server-protocol/)
