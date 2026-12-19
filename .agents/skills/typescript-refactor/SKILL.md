---
name: typescript-refactor
description: Apply reviewed native semantic edits for rename, move, quick fixes and cross-file refactoring while preserving contracts.
---

# typescript-refactor

Read `docs/development/tooling/typescript-native/refactoring.md` and the existing `autonomous-refactoring` skill for behavior-preserving changes. Use `typescript-semantic` to resolve the intended declaration and consumers. A rename at an import use may rename only the local alias; resolve the original declaration for an exported-symbol rename. Prefer supported LSP WorkspaceEdit or the existing `pnpm refactor:rename` for its documented subset. Review URI, version, original content, encoding, scope, edit ranges and resource operations before applying; reject stale or unexpected edits. Check public exports, wire keys, dynamic consumers and authorization. Use supported code actions and file moves only after capability and edit verification. Run `pnpm typecheck`, affected checks and applicable official Oracles workflow for behavioral or owned-code changes. Compare before/after observations and diff; do not treat typecheck as behavior evidence.
