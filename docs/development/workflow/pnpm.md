<a id="pnpm-與-nodejs"></a>

# pnpm and Node.js

<a id="版本與安裝"></a>

## Versions and installation

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A["Compare pnpm --version and node --version with packageManager and engines.node"] --> B["Compare packages and CLIs with the root importer in pnpm-lock.yaml"]
    B -->|Multiple versions| C["Check the actual importer and run pnpm why for the package if needed"]
    B -->|Verified| D["pnpm install --frozen-lockfile"]
    C --> D
    D --> E["Use pnpm run for project scripts and pnpm exec for installed tools"]
    E -->|Missing tool or version mismatch| F["Check installation and the original error first"]
```

CI and deployment each provision the specified versions through their own mechanisms. Tools outside the repository use their own pinned versions. Package declarations can specify ranges. When changing dependencies, check declarations, the lockfile, and callers together. The `pnpm-workspace.yaml` configuration uses an isolated linker, a project virtual store, `verifyDepsBeforeRun: error`, `allowBuilds`, and `overrides`.

[Package versions and scripts](../../../package.json) · [Lockfile](../../../pnpm-lock.yaml) · [Workspace configuration](../../../pnpm-workspace.yaml) · [pnpm settings](https://pnpm.io/settings) · [pnpm exec](https://pnpm.io/cli/exec)

When adding or modifying `allowBuilds` or `overrides` entries, document the rationale next to the setting. Include any related issue or version condition for removing the entry so it can be reviewed during dependency upgrades.

<a id="新工作階段的環境準備"></a>

## Preparing a new session

[Open the full guide](environment.md).

<a id="驗收入口"></a>

## Verification entry points

Codex selects the smallest sufficient set of checks based on the task, Git diff (including untracked files, deletions, and renames), source Context, public contracts, and reverse and transitive dependencies. Identify the claims to verify and the affected scope first, then select from the independent entry points below. Do not build a local all-in-one runner or custom test selection engine.

Use the [package scripts](../../../package.json) to confirm availability. Available checks include `pnpm typecheck`, `pnpm lint`, `pnpm check:contracts`, `pnpm check:api-docs`, `pnpm check:dependencies` and `pnpm build`. Run `pnpm test:e2e` for the [local session scenarios](../verification/playwright.md). The wider regression suite and CI gate remain absent. Dependency checks establish import boundaries. Contract checks validate Operation wiring and inventory references. Neither proves authorization, replay, atomicity or browser behavior. For each affected obligation, record observed results or the remaining gap.

<a id="pr-生命週期與回歸門檻"></a>

## PR lifecycle and regression gates

Direct commits are the project default. Creating a branch or PR requires explicit authorization. A direct commit grants no deployment permissions. Require regression evidence for the current candidate SHA before release.
