# Architecture Verification

- **MUST** Define reproducible checks from [current architecture](../../docs/development/architecture.md), applicable README and AGENTS.md; provide applicable positive/negative cases and precise diagnostics for rule changes.
- **MUST NOT** Substitute relaxed allowlists, excluded production paths, name counts or text declarations for recognizable structural evidence.
- **MUST NOT** Claim AST or contract wiring checks prove runtime authorization, transactions or business semantics.
- **MUST** Verify affected checks through existing named entry points per [Architecture Verification guide](README.md).
