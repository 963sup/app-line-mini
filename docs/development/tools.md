# Tool directory

Select tools by need, not as a mandatory sequence. Check availability and pinned versions; report missing verification. Use the entries below for API alignment, impact analysis, semantic edits and verification.

## Context7

Look up public API details for the installed version. Follow [disclosure limits](workflow/codex.md#外部文件技能與來源封裝).

## TanStack

Trace the importer and use the [package guides and official sources](stack/tanstack.md#intent) to confirm framework behavior.

## Graphify

Use the [Graphify CLI](tooling/graphify.md) for unclear cross-domain dependencies. Confirm candidate edges in current source.

## TypeScript Native

Use [native tooling](tooling/typescript-native-lsp.md) for LSP diagnostics, definitions and completion. Use language service references, rename and quick fixes where supported. Check AST nodes and type checker results for batch edits. Run `pnpm typecheck` for project checks. Use `--watch` for feedback only. Check compatibility before using `tsgo`.

## Oracles

Use `$oracles-explore` for counterexamples across values or operation sequences. Follow [selection and isolation](workflow/codex.md#tanstack-oracles).

## Playwright

Exercise browser flows with [Playwright](verification/playwright.md). Assert DOM state and request effects. Capture screenshots for visual changes.

## Source search

Use `rg` or `git grep` for known identifiers and [ast-grep](verification/ast.md) for syntax patterns.

## Firebase Emulator

Verify data access, rejection and transactions with isolated fixtures using the [Firebase guide](integrations/firebase.md).

## Git

Confirm the Box, branch and tools via [environment preparation](workflow/pnpm.md#新工作階段的環境準備). Follow the [worktree lifecycle](workflow/codex.md#工作資源與收尾).
