---
name: typescript-semantic
description: Resolve TypeScript symbols, types, references and syntax using native LSP or public Compiler API; read-only semantic analysis.
---

# typescript-semantic

Read `docs/development/tooling/typescript-native-lsp.md`, `docs/development/tooling/typescript-native/lsp.md` and `ast-api.md` in that directory. Prefer `pnpm exec tsc --lsp --stdio` for targeted queries and `typescript/sync` or documented public exports for project analysis. Inspect initialize capabilities and position encoding, synchronize documents, resolve actual declarations and aliases, then inspect types and references. Use diagnostics, hover, completion, signature help and hierarchies only when supported and relevant. Distinguish advertised from exercised methods; absent capabilities are not evidence of absence of references. Check dynamic consumers separately. Release snapshots and owned server processes. Route writes to `typescript-refactor`. Never infer symbol identity from spelling or business equivalence from assignability.
