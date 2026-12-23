<a id="pnpm-與-nodejs"></a>

# pnpm and Node.js

<a id="版本與安裝"></a>

## Versions and installation

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A["Compare pnpm --version and node --version with packageManager and engines.node"] --> B["Compare packages and CLIs with their importer in pnpm-lock.yaml"]
    B -->|Multiple versions| C["Check the actual importer and run pnpm why for the package if needed"]
    B -->|Verified| D["pnpm install --frozen-lockfile"]
    C --> D
    D --> E["Use pnpm run for project scripts and pnpm exec for installed tools"]
    E -->|Missing tool or version mismatch| F["Check installation and the original error first"]
```

CI and deployment each provision the specified versions through their own mechanisms. Tools outside the repository use their own pinned versions. Package declarations can specify ranges. When changing dependencies, check declarations, the lockfile, and callers together. The `pnpm-workspace.yaml` configuration uses an isolated linker, a project virtual store, `verifyDepsBeforeRun: error`, `allowBuilds`, and `overrides`. It also enforces the 24-hour `minimumReleaseAge: 1440` and `minimumReleaseAgeStrict: true` so resolution cannot silently create a release-age exception.

The application root, `tooling/oracle-lint`, and `.agents/skills/playwright-skill` are separate workspace importers. The root `pnpm-lock.yaml` is the only package dependency lockfile. Restore all importers with one frozen install from the root; do not run npm installs in workspace packages. `skills-lock.json` records skill provenance, not package dependencies. Preserve importer-specific versions and actual peer resolution. Do not add peer or supply-chain exceptions to make installation pass.

[Package versions and scripts](../../../package.json) · [Lockfile](../../../pnpm-lock.yaml) · [Workspace configuration](../../../pnpm-workspace.yaml) · [pnpm settings](https://pnpm.io/settings) · [pnpm exec](https://pnpm.io/cli/exec)

When adding or modifying `allowBuilds` or `overrides` entries, document the rationale next to the setting. Include any related issue or version condition for removing the entry so it can be reviewed during dependency upgrades.

If the policy rejects a stale lockfile entry for a package being replaced, first inspect the affected importers, package metadata and peer snapshots. Remove only the rejected version’s stale entries when a normal targeted resolution cannot proceed, then let pnpm resolve the exact declared replacement with fresh metadata and strict peer checking. Never fabricate integrity values, disable the policy or refresh unrelated ranges to make resolution pass. Review the lockfile diff and verify a fresh frozen install before delivery.

<a id="新工作階段的環境準備"></a>

## Preparing a new session

[Open the full guide](environment.md).

<a id="驗收入口"></a>

## Verification entry points

Codex selects the smallest sufficient set of checks based on the task, Git diff (including untracked files, deletions, and renames), source Context, public contracts, and reverse and transitive dependencies. Identify the claims to verify and the affected scope first, then select from the independent entry points below. Do not build a local all-in-one runner or custom test selection engine.

For any maintained TypeScript change, including verification scripts and test helpers,
require the native compiler and the project Oxlint check (`pnpm lint` or
`pnpm lint:prepared` after current translation generation) before delivery.
Oracle lint checks different rules and never substitutes for project Oxlint.
Compare failures against the same base SHA; preserve unrelated contract findings and
fix newly introduced diagnostics before pushing.

Use the [package scripts](../../../package.json) to confirm availability. Available checks include `pnpm typecheck`, `pnpm lint`, `pnpm check:contracts`, `pnpm check:api-docs`, `pnpm check:dependencies` and `pnpm build`. Run `pnpm test:e2e` for the [local session scenarios](../verification/playwright.md). Check the verification and Oracle workflows separately for the same commit. Dependency checks establish import boundaries. `pnpm analyze:knip` reports unused code and dependencies. Verification CI runs lint, dependency checks, property checks, and Knip independently after setup, preserving their failure exit codes even when another check fails. Browser verification requires successful setup, Chromium installation, and the emulator probe; an unrelated contract finding does not suppress its evidence. Contract checks validate Operation wiring and inventory references. Neither proves authorization, replay, atomicity or browser behavior. For each affected obligation, record observed results or the remaining gap.

<a id="pr-生命週期與回歸門檻"></a>

## PR lifecycle and regression gates

Direct commits are the project default. Creating a branch or PR requires explicit authorization. A direct commit grants no deployment permissions. Require regression evidence for the current candidate SHA before release.

## Behavioral Oracles

### Oracle reference checks

Run `pnpm check:oracle-docs` after generation. The read-only check requires one nonempty section for each of Purpose, Scope, Laws, Authority, Invariants, State Transitions, Edge Cases, Counterexamples, Known Limitations and Unresolved Design Decisions. Within Laws, use a level-three heading for each stable uppercase, hyphenated ID with a numeric suffix. Immediately after Purpose, show public API contract examples as a fenced code block of `call // → result` lines, reflecting the existing laws rather than assertions or test helpers. Register each ID exactly once across files using a direct top-level oracleProperty call with a literal ID or a top-level string constant. Never renumber existing IDs. The migrated integration suite retains its five pre-existing lowercase replay IDs. Include an explicit statement if there are no open decisions. The checker verifies structure and correspondence. Reviewers judge meaning.

[Catalog](../../oracles/README.md) · [CI and review](github.md#oracle-documentation)

1. Use the Node and pnpm versions declared in package.json. Restore with `pnpm install --frozen-lockfile`. Run `pnpm check:oracles` to check installed versions, the independent Oracle lint installation, CLI options, skills and the reference inventory. A version mismatch requires restoring the pinned tools or reviewing an upgrade separately.
2. Add `tests/oracles/<context>/<context>-<name>.oracle.test.ts` with literal `owns` entries under src. Use the Context directory name or integration for cross-context contracts. Use package-relative source paths, relative imports and synthetic data only. Project the opening Markdown block with `pnpm docs:oracles`. Review the diff. Remove stale generated references explicitly after moves. The catalog and references are generated together.
3. Run `pnpm check:oracle-docs` independently of the mutation CLI. Run `pnpm test:oracles --seed 42` for the full isolated campaign. Vitest discovers files and oracle-gaps selects owners from the union of declared sources. Reports under .data/oracle-reports are local. Any missing baseline, failed or skipped test, nondeterminism, provisional report or surviving mutant requires investigation.
4. If CI fails, reproduce from the same commit and seed. Use the report replay command for diagnosis. A docs-only check never substitutes for a failed campaign. Keep prior reports outside Git and remove local runs after review. No production accounts, external credentials or emulator services are needed.

### Feedback by task impact

| Level  | Command                                            | Evidence                                                     |
| ------ | -------------------------------------------------- | ------------------------------------------------------------ |
| Fast   | `pnpm test:oracles --fast --law PREF-LOCALE-01`    | Native Vitest on selected files; no mutation claim           |
| Impact | `pnpm test:oracles --context preference --seed 42` | Full Oracle baseline and all mutations of selected sources   |
| Full   | `pnpm test:oracles --seed 42`                      | Unchanged CI gate: every registered source and full baseline |

Select one of `--law <ID>`, `--context <owner>`, `--source <registered src path>` or
`--diff-base <commit>`. Context accepts a catalog area, invariant registry owner or physical Bounded Context.
A law selects its entire file, not just one test; source selects every declaring file.
Mutation scope includes all sources declared by those files. Other laws remain in the
full baseline. A source without registered ownership is rejected.

Preview with `pnpm test:oracles --list --diff-base HEAD`. The Git selector combines
declared owners and native Vitest affected-file discovery; untracked, unknown, removed,
tooling or otherwise unbounded changes conservatively select the full inventory.
An empty diff also selects the full inventory. Do not interpret an empty selection as a pass.
The scoped campaign never replaces the full CI gate. Avoid running a separate Vitest
baseline immediately before the same mutation campaign unless fast feedback is useful:
Oracles 0.0.8 runs the owned Oracle files for each source batch. The runner first verifies a seeded native Vitest full baseline on the same isolated snapshot (the CLI full baseline also needs all source ASTs), then validates each batch against its exact catalog owners and unchanged mutation thresholds. Batches start with at most four sources to bound memory; a resource-aborted batch without a report is subdivided, retaining the failed attempt and requiring all child partitions to pass; the upstream uncovered outcome counts as unowned, never a pass. Record actual durations, exit codes and scope.

### Oracle lint

Run `pnpm lint:oracles` with the official recommended and production presets. The independent `tooling/oracle-lint` workspace manifest and its root lockfile importer pin ESLint 10, its TypeScript parser and TypeScript 6 for syntax analysis only, and pins the Oracle plugin 0.0.2 plus matching Oracles 0.0.8, fast-check, Vitest and Vite peers; the application retains its pinned native TypeScript 7 compiler. Prepare that toolchain with the [environment setup](environment.md#新工作階段的環境準備) `bash scripts/dev/setup.sh --oracles`, or run `pnpm install --frozen-lockfile` from the root. The environment check compares locked and installed versions and verifies that both the parser and its AST implementation resolve the lint importer’s TypeScript 6, not the application TypeScript 7. Do not force incompatible peers or disable Oracle rules. Exclude the generated TanStack route tree and Paraglide output, which are not maintained source. Ordinary LINE operation integration cases run separately through `tests/properties/vitest.config.ts`; the actor law remains in the Oracle suite.

### Regression thresholds

The reviewable [baseline](../../../tests/oracles/baseline.json) records minimum passing tests and detected mutants and maximum gaps and unowned mutants per existing source. New sources start with zero allowed gaps and unowned mutants. Do not relax limits to pass a run. Review source changes and evidence before revising the baseline. Totals cannot detect two mutations trading places. Inspect individual gaps in the artifact.

At migration from ec77d5c the IAM invitation boundary had no gaps. Existing integration checks left 3 gaps in Repository grants, 4 in LINE retries and 202 in LINE event selection. Repository and LINE maintainers should review the report, supply missing witnesses under approved laws and propose new contracts separately. Unowned functions require a separate scope decision. Reduce limits after verified improvements. Zero gaps is the target.
