# Architecture Verification

- **MUST** Derive reproducible checks from the [current architecture](../../docs/development/architecture.md), applicable README and AGENTS.md. For rule changes, provide applicable positive and negative cases with precise diagnostics. Verify affected checks via existing named entries per the [Architecture Verification guide](README.md).
- **MUST NOT** Substitute relaxed allowlists, excluded production paths, name counts or text declarations for recognizable structural evidence.
- **MUST NOT** Claim AST or contract wiring checks prove runtime authorization, transactions or business semantics.
