# Oxlint

`pnpm lint` first compiles the i18n types, then scans the entire repository with `oxlint --type-aware --deny-warnings .`. The [root configuration](../../../oxlint.config.ts) loads `@tanstack/oxlint-config`. Oxlint invokes `oxlint-tsgolint` and uses the shared [TypeScript configuration](../../../tsconfig.json). Verify the effective rules using `package.json`, the lockfile, and the output of `pnpm exec oxlint --print-config vite.config.ts` from the same commit. Also check which files the `lint` command scans and what determines its exit status.

<a id="設定變更驗收"></a>

## Verifying configuration changes

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Old["Save the effective rules before making changes"] --> New["Compare them with the merged configuration"]
    New --> Rule{"Any rules missing or downgraded?"}
    Rule -->|Yes| Fix["Check the order of presets and overrides"]
    Fix --> New
    Rule -->|No| Check["Verify type-aware diagnostics and the exit code for warnings"]
    Check --> Reproduce["Reproduce the results with a clean install"]
```

Keep the `oxc` plugin and the `correctness` category enabled. Verify the actual diagnostics with `typeAware: true` and `--deny-warnings`. Reproduce the results in isolation using the lockfile from the same commit to rule out interference from shared Box tools.

<a id="處理診斷"></a>

## Resolving diagnostics

1. Identify the cause using the rule ID, source location, and input that reproduces the diagnostic. Run `pnpm exec oxlint path/to/file.ts` to reproduce it on a single file. To look up a rule, use `pnpm exec oxlint --rules` or consult the official documentation for the installed version.
2. Fix the code that triggered the diagnostic first. When applying automatic fixes through the CLI, limit the scope to the relevant files and review the diff carefully, especially when using options that can change behavior.
3. Rerun the targeted scan and `pnpm lint`. Use [Oxfmt](oxfmt.md) to check formatting, [TypeScript](typescript.md) to check types across modules, and [AST checks](../verification/ast.md) to verify Context boundaries.

[Lint script](../../../package.json) · [Lockfile](../../../pnpm-lock.yaml) · [Oxlint CLI reference](https://oxc.rs/docs/guide/usage/linter/cli)
