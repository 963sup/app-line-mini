<a id="專案指令"></a>

# Project Commands

[Current Architecture · Mechanical Acceptance Rules](../docs/development/architecture.md#機械化驗收規則)

Scripts convert development intent into reproducible commands; they do not own product business rules, test assertions, or simulation data. Inherit `../AGENTS.md` and `AGENTS.md`. [package.json](../package.json) is authoritative for public commands; select tests using the [pnpm Guide](../docs/development/workflow/pnpm.md#驗收入口).

<a id="目錄與所有權"></a>

## Directories and Ownership

| Location                 | Responsibility                                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| [check/](check/)         | Environment readiness diagnostics and shared Git formatting file selection; fix formatting only with explicit `--write`                     |
| [dev/](dev/)             | On-demand environment initialization, local services, Workers, and process lifecycle; real-device LINE mode requires separate authorization |
| [verify/](verify/)       | Node test grouping, diagram inventory, Oracle discovery, derived references and isolated verification                                       |
| [operation/](operation/) | Operation scaffold, contracts, and API route table                                                                                          |
| [line/](line/)           | Named Rich Menu operational entry points                                                                                                    |

Run `pnpm docs:diagrams` to refresh the derived diagram catalog. The [diagram guide](../docs/development/tooling/mermaid.md#verification) describes the read-only comparison. The [Oracle commands](../docs/development/workflow/pnpm.md#behavioral-oracles) also authorize the derived Oracle references and catalog. Both inventories are rebuilt from source.

Work that native CLIs can complete directly remains in package.json. Tests and assertions stay in tests or source Contexts; fixtures, seeds, and simulators stay in mocks; product Adapters stay in src. Production Runtime does not depend on scripts. Do not introduce general task frameworks or unapproved generators.

## Source checks

Run `pnpm lint` for REST address conventions, retired identifiers and identity fallback rules.
`pnpm check:greenfield` checks module names, Core admission and named consumers of public
exports and ports. `pnpm check:dependencies` combines the architecture and documentation gates.
CI prepares localized messages once and runs the prepared lint and browser commands.

<a id="靜態依賴"></a>

## Static Dependencies

<a id="diagram-01"></a>

```mermaid
flowchart LR
  subgraph OWN["scripts/"]
    D["dev/line.ts"]
    O["operation/"]
    L["line/"]
    V["verify/"]
    C["check/"]
  end
  subgraph DEP["Sources and Consumers"]
    P["package.json"]
    CT["Operation Contracts / routes"]
    T["Verification cases"]
    I["Public Platform Capabilities / Native CLI"]
  end
  P -->|Command entry point| O
  P -->|Command entry point| L
  P -->|Command entry point| V
  P -->|Command entry point| C
  P -->|Local startup| D
  D -->|Isolated environment, Vite, Worker| I
  O -->|Inventory source| CT
  L --> I
  V -->|Acceptance command| T
  C --> I
```

The diagram includes imports, analysis sources, and command references, not stage ordering; production product Runtime does not depend on scripts.

<a id="依賴白名單"></a>

## Dependency Allowlist

| Source         | Allowed Dependencies                                                         | Prohibitions or Restrictions                                                                                                                  |
| -------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| operation/     | Public contracts, existing AST/framework interfaces                          | check/dry-run is read-only; no unapproved generators                                                                                          |
| line/          | Existing platform publishing contracts and named technical capabilities      | Do not expand side effects or publishing targets                                                                                              |
| dev/rename.ts  | Native TypeScript Compiler API, Git tracked inventory                        | [Rename Preview and Digest Verification](../docs/development/tooling/typescript-native-lsp.md#批量更名具名函式); write only on explicit apply |
| dev/line.ts    | Node child processes, local simulators, LINE configuration, Vite, and Worker | Real devices require explicit --real and verification of the development project and Bot; no automatic production fallback                    |
| verify / check | Native CLIs, existing tests, and environment checks                          | Do not swallow nonzero exits                                                                                                                  |

<a id="公開入口"></a>

## Public Entry Points

[setup.sh](dev/setup.sh) only prepares specified environment capabilities and forwards the caller's commands and exit codes. Run directly with Bash if pnpm is absent; use `pnpm dev:setup` if a compatible version exists. See [Environment Preparation](../docs/development/workflow/pnpm.md#新工作階段的環境準備); do not add acceptance orchestrators.

Named commands are maintained by [package.json](../package.json). `pnpm dev:vite` and `pnpm dev:worker` manage child processes, stop signals, and failure exits through the [LINE Launcher](dev/dev-line.tool.ts). [LINE Development Guide](../docs/development/integrations/line/README.md) · [Rich Menu Publishing](../.github/README.md#公開入口)

<a id="驗收執行"></a>

## Verification Execution

Select independent capabilities using the [pnpm Acceptance Guide](../docs/development/workflow/pnpm.md#驗收入口); no full local orchestrator is provided. Build may update route artifacts; if both Build and typecheck are needed, build before checking types.

The previous test inventory and Node selector were retired. Check the current package scripts before selecting a runner. For emulator verification, isolate seed accounts and state. Keep separate emulator lifecycles until isolation is proven. Measure changes to parallelism or sharing under the same conditions.

<a id="驗收要求"></a>

## Verification Requirements

- Generator check/dry-run is read-only; production writes are limited to the target, and failure returns a nonzero exit code.
- Local and CI use the same named commands and do not rerun already-covered checks.
- Do not weaken isolated environments, production resource safeguards, existing assertions, or acceptance coverage.
- Record actual commands, file selection, case counts, duration, exit codes, and unfinished work. Do not claim full acceptance passed if it was not run.

## Strategy inventory

From the repository root run `pnpm check:strategy` after dependency preparation. This read-only check resolves active roots, validates cross-owner graph entries and [the Context diagram](../docs/development/architecture.md#diagram-08) including type-only edges, checks duplicate collection claims and joins operation evidence. It fails on mismatches. Use `pnpm check:contracts` for transport and public ID validation. Static declarations do not prove runtime writes.

Capture `node scripts/verify/verify-strategy.tool.ts --list > /tmp/before.json` before a move. After the move run `node scripts/verify/verify-strategy.tool.ts --compare=/tmp/before.json --list > /tmp/after.json`. Compare mapping, modules and collection paths separately with jq and diff. Contract metadata, operation identities, Current evidence retention, prior Law ownership, invariant text, calibration factories and enumerated calibration floors are checked automatically. Review intentional differences before rebasing.

Supply `--report=<path-to-results.json>` from the same revision and seed to attach killed mutant IDs by Law. Empty reports and non-killed outcomes fail this check. Keep the original run and revision with each snapshot. Null means no direct count or observed kill supplied. It never proves zero gaps. The Oracle runner enforces mutation floors and complete baseline coverage independently.

## Semantic evidence

Use the [review contract](../docs/architecture/adr/0006-semantic-evidence.md). Run from the root with installed dependencies. Use a new temporary directory for each comparison.

```sh
tmp=$(mktemp -d)
node scripts/verify/verify-strategy.tool.ts --list > "$tmp/before.json"
# After the proposed change, use results.json from the same code and seed.
node scripts/verify/verify-strategy.tool.ts --compare="$tmp/before.json" --report="$REPORT" --list > "$tmp/after.json"
jq '.operations[] | select(.coverage=="unverified")' "$tmp/after.json"
jq '.catalog[] | {id,authority,kind,lawIds,operations,checks,sources}' "$tmp/after.json"
jq '.routes | group_by(.route) | map({route:.[0].route,count:length})' "$tmp/after.json"
```

Run `pnpm test:oracles --seed 42` for the complete campaign and set REPORT to its printed result path. A check reference is a declared scenario, not its result. Inspect failure, owners and law together. For a missing attribution compare the owned targets against every route before proposing a new calibration. The dependency gate validates the current registry. Run the explicit base comparison before push to detect a lost link even when another operation gains one.

## Verification obligations

Run `pnpm check:strategy` and inspect `node scripts/verify/verify-strategy.tool.ts --list | jq '.obligations[] | select(.risk=="P0")'`. Join operations, catalog and obligations on intent as described in [ADR-0008](../docs/architecture/adr/0008-verification-obligations.md). Review every change to a profile challenge or test observation. If a scenario changes, inspect the digest mismatch in the strategy assertion and verify the entire affected case before accepting a new digest.

Capture the pre-change list outside tracked files. Run `pnpm test:oracles --seed 42` and supply its complete results file to `node scripts/verify/verify-strategy.tool.ts --compare="$BASE" --report="$RESULTS" --list`. A baseline containing mutation routes requires a report. Check the run inputs and source revision separately. A narrow replay is diagnostic only. Keep the original comparison file when recording a successor.

## Decision trace

From the repository root use Node with installed dependencies. The existing strategy command reads [reviewed scope](verify/decisions.json) and emits derived relationships to stdout. It writes no application data. See [ADR-0009](../docs/architecture/adr/0009-decision-trace.md) for the tuple format and [verification obligations](#verification-obligations) for comparison inputs.

```sh
node scripts/verify/verify-strategy.tool.ts --list > "$SNAPSHOT"
jq '.trace.decisions[] | select(.authority=="iam/invitation")' "$SNAPSHOT"
jq '.trace.facts[] | select(.authority=="preference/localization")' "$SNAPSHOT"
jq '.trace.alignment[] | select(.decisions|length==0)' "$SNAPSHOT"
jq '.trace.decisions[] | select(.mode=="review" or (.intents|length==0))' "$SNAPSHOT"
```

Use a fresh ignored snapshot path. Structural violations and baseline losses return nonzero. Review candidates are visible even on success. For a mutation baseline pass the complete same-revision report. Preserve the previous snapshot rather than regenerating it from the proposed tree.

## Local artifact retention

Run pnpm check:disk before a long campaign. It reports available space and exits unsuccessfully below 1 GiB. Each mutation run places its temporary database in the isolated execution directory and removes that directory on exit. Reports stay in .data/oracle-reports. Place a KEEP file inside any report directory that must survive cleanup. Run pnpm clean:artifacts to keep the newest three completed unpinned runs and remove older reports containing only known output files. Incomplete runs, unknown files and pinned results need separate review.

## Domain measurements

Run pnpm check:domain to inspect the Domain, Application, both Port directions and Contracts. Compare nonblank lines including comments, file count, output port count, and counts of if statements, conditional expressions and switch cases. The duplicate check compares function declaration bodies of at least 60 characters after whitespace normalization. Treat those counts as maintenance indicators. They do not establish engineering hours or rule equivalence. For a failed check inspect the owning behavior and consumers before changing an abstraction.

The domain check also rejects direct field assignments and nested array mutations through named input parameters. It cannot infer identity through arbitrary aliases, reflection or external callbacks. Keep runtime tests for authorization, snapshot isolation, replay and refusal.

For Application and Ports, the layer check reserves Request and Response for web transport and rejects direct framework and provider imports, including type-only references. Use intent-specific names for application payloads. Review indirect aliases and runtime behavior separately.
