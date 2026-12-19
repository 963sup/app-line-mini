---
name: typescript-native
description: Use the pinned native TypeScript compiler for type errors, project configuration, module resolution, build and watch diagnostics.
---

# typescript-native

Read `docs/development/standards/typescript.md` and `docs/development/tooling/typescript-native-lsp.md` (pinned capabilities). Use `pnpm exec tsc --version`, `--help --all`, `--showConfig` and the existing `pnpm typecheck` entry point. The installed native executable is `tsc`; do not assume a separate `tsgo` binary. Use the configured Vite build for runtime artifacts. Use supported build, watch, incremental, project references, traceResolution and extendedDiagnostics options only when applicable; finish watch work with a terminating check. Route symbol questions to `typescript-semantic`. Report actual diagnostics and exit status, not merely version output. Recheck capabilities after upgrades using the existing guides and isolated positive/negative fixtures.
