<a id="codex-開發指南"></a>

# Codex development guide

Apply the repository rules and the [current architecture](../architecture.md) within the authorized task scope. This guide grants no additional permissions.

<a id="任務與證據"></a>

## Tasks and evidence

<a id="development-strategy-and-tooling"></a>

### Task execution

1. **Resolve instructions.** Read the effective repository root instructions (`AGENTS.md` unless overridden) and the [task routing matrix](../README.md#任務路由矩陣). For each target path, check every directory from the repository root to the file’s parent for applicable `AGENTS.override.md` or `AGENTS.md`. Read any missing instructions before editing, including when the scope expands. For example, edits to this guide also require `docs/AGENTS.md`.
2. **Prepare the workspace.** Follow [environment preparation](environment.md#新工作階段的環境準備) to connect to Upstash Box `app-line-mini` by its unique ID `needed-pug-99051`, verify tool versions and synchronize `work` safely. Check sandbox persistence, the remote, baseline SHA and uncommitted changes. Select a [worktree](#工作資源與收尾) before editing.
3. **Define the outcome.** Identify constraints and acceptance criteria. For product changes, trace the entry point to the [owning Context and consumers](#產品任務的局部開發). For documentation, check the relevant sources and references.
4. **Implement the smallest sufficient change.** Follow [simplification guidance](#根因與漸進精簡). For automated TypeScript edits, follow the [pinned toolchain procedure](../tooling/typescript-native-lsp.md#確定性修改與語意收斂).
5. **Verify the outcome.** Run the [applicable checks](#執行與觀察), fix in-scope failures and rerun affected checks. Rescan the changed scope and review the diff.
6. **Deliver and report.** Complete [authorized delivery and cleanup](#工作資源與收尾). Report changes, evidence, unresolved gaps and any retained resources.

Complete small tasks directly. Split complex work into independently verifiable outcomes.

### Isolated delivery to work

For an authorized direct push to `work` using a temporary worktree, follow the decision points below. Resolve all relevant uncertainties before editing. For other delivery modes, see [workspace resources and cleanup](#工作資源與收尾).

<a id="diagram-02"></a>

```mermaid
flowchart TD
    Start["Read applicable instructions and sync origin/work"] --> Tree["Create an isolated task worktree"]
    Tree --> Scope{"What is unclear?"}
    Scope -->|API| Docs["Check pinned docs with Context7 or TanStack"]
    Scope -->|Dependencies| Map["Trace callers with Graphify and TypeScript"]
    Scope -->|Behavior| Probe["Probe the contract with Oracles"]
    Scope -->|Scope is clear| Edit["Make the change and run relevant checks"]
    Docs --> Edit
    Map --> Edit
    Probe -->|Contract confirmed| Edit
    Probe -->|Contract disputed| Hold["Preserve work and report the blocker"]
    Edit --> Result{"Checks passed?"}
    Result -->|Fixable failure| Edit
    Result -->|Blocked| Hold
    Result -->|Yes| Push["Commit and push to the authorized target"]
    Push --> Safe{"Remote verified and worktree safe to remove?"}
    Safe -->|Yes| Clean["Remove only the task worktree"]
    Safe -->|No| Hold
```

### Scope and tool selection

- **MUST** Enumerate repository-wide review scope; apply consistent criteria, fix confirmed same-class issues in the same pass when asked, and report coverage and blockers.

For business ownership, consult the [Domain Map](../../../src/contexts/domain-map.md) and [domain index](../../../src/contexts/README.md). For boundary reviews, use the [verification priorities](../../../src/contexts/domain-map.md#待驗證優先序), then inspect the source charter, model, Port, and actual operations. Pending items are not confirmed defects or approved migrations; a directory alone does not establish ownership.

Start with the requested outcome and the consequence of a wrong decision. For documentation
alone, check instructions, links and executable examples. For a failing check, trace the
reported symbol or dependency to its consumers before choosing a fix.

- For unclear ownership, combine `architecture-governance` and `domain-governance`. Use
  `ddd-context-mapping` to identify who owns the fact, who may refuse the operation and what
  must change atomically. Use `ddd-tactical-patterns` within that boundary when an invariant
  needs a model.
- For uncertain dependencies, follow the Graphify route below. Use Repomix Explorer when
  available or the pinned CLI to bundle only the relevant contracts, callers and tests. Confirm
  candidate edges with TypeScript definitions and references, then check runtime wiring. A graph
  cluster alone cannot justify a new Context.
- For repeated violations, use `autonomous-refactoring` with the
  [semantic skills](#semantic-tooling-skills). Confirm runtime use before deleting unused code.
  For forbidden imports, correct ownership or dependency direction before adding a Port. Compare
  affected callers and dependencies before and after the change.
- When the trace reaches a business decision, apply [Oracle selection](#tanstack-oracles) before
  editing production. Verify the affected promise with an accepted case and a refusal or replay.
  Rerun the originating check and verify that the same cause no longer affects related
  consumers.

Use the [specialized guides](../README.md#專項指南) when the task calls for them. Confirm the graph revision, package versions and actual callers against the current worktree.

| When                                           | Action                                                                                                                                                                                                                                                                      |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A package API is unclear                       | Use [Context7](#外部文件技能與來源封裝) for the installed version and [TanStack sources](#tanstack-任務路由) for framework conventions.                                                                                                                                     |
| A cross-domain change has unclear dependencies | Start with `rg` or `git grep`. Use the [Graphify CLI](../tooling/graphify.md) to map candidate dependencies in code or docs. Confirm call chains in source. Use [Repomix](../tooling/repomix.md) only for bounded source bundles.                                           |
| Symbols cross files                            | Use [TypeScript Native LSP](../tooling/typescript-native-lsp.md) for diagnostics, definitions and completion. Use supported language service operations for references, renames and quick fixes. Review public names and wire keys.                                         |
| A batch edit depends on syntax or types        | Use ast-grep for syntax patterns. Use the pinned AST API and type checker where supported to resolve nodes and symbol identity. Verify edit counts, the diff and idempotency.                                                                                               |
| TypeScript changes                             | Run `pnpm typecheck` for project-wide checks. It compiles translations and runs native TypeScript 7 through `tsc`. Use configured build commands for builds. Use `--watch` for local feedback and `tsgo` only with a compatible toolchain. Finish with a terminating check. |
| Behavior varies by input or replay             | Apply the [Oracles selection and isolation rules](#tanstack-oracles).                                                                                                                                                                                                       |
| A browser flow changes                         | After applicable static checks, use [Playwright](../verification/playwright.md) for targeted headless E2E tests. Assert DOM outcomes, inspect or intercept requests as needed, and capture screenshots for visual changes.                                                  |

<a id="按需讀取文件"></a>

### Reading documentation on demand

Choose a starting point using the [task routing matrix](../README.md#任務路由矩陣). Look up known headings or IDs directly and retain the source’s scope and delivery status. Use diagrams for navigation. Consult source contracts and tests for rejection, revocation, redelivery, and concurrency conditions.

From the project root, search the operation inventory and HTTP route table by full ID. RPC-only operations appear only in the inventory. If nothing matches, trace the path or symbol. A prefix alone cannot identify the owner or establish that an implementation is missing.

```sh
id=account.directory.read
git grep -nF -e "\`$id\`" -e "[$id](" -- docs/development/operations.md src/interfaces/routes/api/README.md
```

The following example works for Markdown headings on their own lines. First extract one section without its subsections. If the heading is missing or duplicated, the command exits with a nonzero status. Use `grep -nE '^#{1,6} ' "$file"` to locate the heading and check its parent section. To include subsections under a level-two heading, replace `/^#+ /` with `/^##? /`.

```sh
file=src/contexts/domain-map.md
awk -v h='## Context Map（上下文關係）' '
  /^#+ / { show = ($0 == h); if (show) hits++ }
  show { section = section $0 ORS }
  END { if (hits != 1) exit 1; printf "%s", section }
' "$file"
```

When checking across documents, compare [LINE dispatch](../../../src/infrastructure/integrations/line/README.md#issueclosed-群組通知) with [notification eligibility](../../domain/repository.model.md#scope-34), and [document sources](../../domain/repository.model.md#model-4) with [label copying](../../domain/repository.model.md#scope-12).

<a id="根因與漸進精簡"></a>

### Root causes and incremental simplification

Derive the smallest sufficient solution from required behavior, invariants, contracts, ownership, and actual consumers. Use strategic DDD to locate ownership and tactical DDD to enforce invariants. Apply first principles and Occam’s razor when comparing alternatives. Reuse existing contracts and pinned capabilities; add an abstraction only for a concrete requirement or necessary isolation boundary.

Trace actual calls, data, and dependencies to identify duplicate authority, unnecessary indirection, parallel paths, obsolete compatibility layers, and speculative mechanisms. Check their rationale, static and runtime consumers, and compatibility or retention obligations. Remove or consolidate confirmed redundancy within the authorized scope, including obsolete wiring and documentation. When evidence is insufficient, preserve it and explain why. Report material out-of-scope issues; avoid unrelated cleanup.

Use Git diffs, dependency analysis, contracts, and targeted tests to show what changed and verify preserved behavior. Preserve authorization, transactions, compatibility, tests, and security. Treat line, file, and layer counts as secondary observations; do not impose reduction quotas, composite scores, or compulsory repository-wide scans.

<a id="產品任務的局部開發"></a>

### Localized development for product tasks

1. Derive requirements and success criteria in the order Business → Architecture → Technology. Locate the source Context and Domain Module in the [requirements index](../../../src/contexts/README.md#從需求找到修改點).
2. Choose a verifiable business outcome and trace its production path through public contracts, Ports, Adapters, Bootstrap wiring, and targeted tests. Follow collaboration contracts when another owner is involved. The source Context owns authorization, policy, state, and events.
3. Reuse applicable Core contracts, Infrastructure mechanisms, Bootstrap assembly, and adopted TanStack, Firebase, and shadcn capabilities. Add shared components only for known consumers with consistent semantics. Let concrete technical gaps drive architecture changes. [Production execution paths](../../../src/README.md#完整執行路徑)
4. Start with local searches and source tests; use AST when import direction or framework entry points are unclear. Verify affected consumers, ownership, contracts, and checks against the [current architecture baseline](../architecture.md#現行架構基準).
5. Support efficiency claims with context scope and elapsed time measured across similar tasks or equivalent verification conditions. Base architectural adjustments on behavioral correctness, business value, and maintenance cost.

<a id="tanstack-任務路由"></a>

### Semantic tooling skills

Combine only the relevant repository skills from `.agents/skills/`:

| Intent                                              | Skill                 |
| --------------------------------------------------- | --------------------- |
| Compiler, configuration, build or watch diagnostics | `typescript-native`   |
| Symbols, types, references or syntax analysis       | `typescript-semantic` |
| Rename, code actions or cross-file semantic edits   | `typescript-refactor` |
| TanStack API, version or framework guidance         | `tanstack-docs`       |

These are entry points to existing guides and tools, not new verification workflows. Apply the Oracles routing below independently when behavior or owned code is affected. Recheck installed capabilities on upgrades; distinguish advertised methods from executed evidence.

### Routing TanStack tasks

Trace the actual importer and pinned version first. Follow the Intent-managed Skill Loading block in the root AGENTS.md. Use `pnpm exec intent list --json` to select the smallest applicable skill, then read the corresponding package skill and its required prerequisites. If the API differs from that version, inspect the installed source. The [TanStack guide](../stack/tanstack.md#intent) maintains the skill index, Source MCP, and CLI entry points. Trace a Router Loader, Query key, or DB Collection to the actual data reader. Reproduce the behavior using browser request counts or a specific Devtools panel before deciding which paths to change.

### TanStack Oracles

- **MUST** Select the applicable version-matched official Oracle skill for behavioral changes, including business logic, authorization, state transitions, data consistency, replay and behavioral refactoring.
- **MUST** Reuse applicable maintained oracles before creating new ones; use ordinary checks for changes without behavioral impact.
- **MUST** Keep one observable promise per law. Record its authoritative contract, checkpoints and limits.
- **MAY** Proceed without another request under standing maintainer approval when an approved contract uniquely determines the outcome. Codex may encode that obligation as a law, extend cases, generators and mutations, and minimize counterexamples. Follow any explicit per-case sign-off required by the selected skill.
- **MUST** Seek a maintainer decision before adopting a new business promise, changing its meaning or resolving missing or conflicting authority. Present the smallest distinguishing example and continue independent work. Preserve all existing protections.
- **MUST** Extend an existing law first. Add a separate oracle only for a distinct failure it cannot reliably detect. Before merging or removing redundant checks, demonstrate equivalent scope and fault detection with the same cases and relevant mutations.
- **MUST** Establish reproducible probes, independent expectations and calibration; demonstrate confirmed defects on unchanged production before fixing them.
- **MUST NOT** Weaken laws, quarantine tests, shrink ownership to hide gaps, or silently waive surviving mutants.

| Task                                                            | Official skill            |
| --------------------------------------------------------------- | ------------------------- |
| Explicit exploration, unknown behavior or latent defects        | `oracles-explore`         |
| Create or change an oracle, or change its owned production code | `oracles-design`          |
| Install, upgrade or configure                                   | `oracles-setup`           |
| Review oracle quality                                           | `oracles-review`          |
| Evaluate review findings before acting                          | `oracles-evaluate-review` |

Treat `$oracles` as a request to select by intent from this table. Load
`@tanstack/oracles#<skill>` with Intent. The five `.agents/skills/oracles-*/SKILL.md` pointers
lead to the same installed skills in `node_modules/@tanstack/oracles/skills/`. Read the selected
skill in full and follow its required references. The pnpm lockfile is the authority for these
package-distributed skills; do not fetch independent copies from main. Restore missing
dependencies with `pnpm install --frozen-lockfile`. Upgrade tools and skills together in a
reviewed change. The current pinned 0.0.8 release provides these five official
skills; use the installed release rather than instructions introduced in later versions.

<a id="語意路由"></a>

#### Choosing evidence by intent

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Goal{"What evidence is needed?"}
    Goal -->|Current redelivery behavior| Trace["Follow calls and contracts from the production entry point"]
    Goal -->|Oracles requested or investigating duplicate effects on redelivery| Probe["Probe the actual entry point with reproducible inputs"]
    Probe --> Rule{"Does the contract determine the expected outcome?"}
    Rule -->|No| Ask["List conflicts and counterexamples for the user to resolve"]
    Rule -->|Yes| Model["Build an independent model from the contract"]
    Model --> Check["Verify the baseline and mutations in isolation"]
    Check -->|Unexpected result| Report["Minimize the counterexample and record reproduction steps"]
    Check -->|No counterexample found| Limit["State the scope and gaps of the checks"]
```

Use the requested scope. If no area is named, start with public behaviors relevant to the task. Expand to the whole repository only for a repository-wide request or when impact cannot be bounded. Rank candidates by user impact, input complexity, coverage gaps and cost. Distinguish inspected behavior from verified behavior.

Before probing, apply [product alignment](../foundations/product-alignment.md) and [foundational models](../foundations/foundational-models.md) to relevant collaboration behavior. Derive expectations from the authoritative contract. Use existing tests, implementation and reference behavior as evidence only. Retain reproducible inputs.

<a id="隔離與驗證"></a>

#### Isolation and verification

Manage tools separately from exploration data. The application pins `@tanstack/oracles`, `fast-check`, and `vitest` in `devDependencies`; the independent Oracle lint workspace pins the matching peers and its own TypeScript parser. Both importers share the root pnpm lockfile, which also pins the official Oracle guidance. Restore all importers with the [environment setup](environment.md#新工作階段的環境準備) or a root frozen install without creating a separate Box tooling project. Knip tracks the maintained Oracle tests and dedicated Vitest config as entries. See the [IAM invitation commands](pnpm.md#behavioral-oracles) for isolated verification and derived documentation. During exploration, check the matching skill in the installed package first. Use an isolated exploration directory and preserve the relative paths of the pure modules under test. Independent packages use their own node_modules and can share the pnpm store. Avoid linking the entire node_modules directory to the main worktree because pnpm could rewrite its installation metadata.

Run exploration files, synthetic data, and mutation checks only in an isolated directory. Derive independent expectations from source contracts and confirm that deliberately incorrect observations are detected. Limit exploratory probes to one boundary. Maintained suites use native discovery in a separate scratch package. Verify the baseline first, then check for surviving mutations with `pnpm exec oracle-gaps --package . --source <source> --seed 42 --contexts 1`. Record the source commit, tool versions, seed, minimal counterexample, and uncovered scope. Run maintained oracles through the gap check, not Vitest alone. Run the official Oracle lint through `pnpm lint:oracles` after editing oracle or owned production files. Avoid rerunning tests already covered by Node or Playwright.

For exploration only, report any counterexample with its contract and reproduction steps. If none appears, state the tested scope and remaining gaps. When the task includes a fix, add the smallest confirmed contract violation to the existing tests, reproduce it before fixing it, then rerun the established verification entry points. Clean up temporary directories after exploration.

<a id="mcp-按需啟用"></a>

## Enabling MCP on demand

[Open the full guide](../tooling/mcp.md).

<a id="外部文件技能與來源封裝"></a>

[外部文件技能與來源封裝](../tooling/mcp.md#外部文件技能與來源封裝)

<a id="執行與觀察"></a>

## Execution and observation

Use named commands from [package.json](../../../package.json) and the [pnpm verification entry points](pnpm.md#驗收入口). Identify the claim to prove before choosing evidence. Do not add a general-purpose verification orchestrator.

| Question                              | Existing sources of evidence                                                                                                      |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Dependencies, contracts, or ownership | [AST](../verification/ast.md), architecture checks, and public contracts at the source                                            |
| Types and references                  | [TypeScript LSP](../tooling/typescript-native-lsp.md) and typecheck                                                               |
| Data, authorization, and transactions | [Firebase Emulator](../integrations/firebase.md) and targeted integration cases                                                   |
| LINE behavior                         | [LINE guide](../integrations/line/README.md), [LIFF Mock](../integrations/line/liff.md#mock-workflow), and the existing simulator |
| UI behavior                           | [Playwright](../verification/playwright.md), DOM, screenshots, and actual production operation results                            |
| Remote failures                       | Corresponding SHA, job, step, and logs on [GitHub](github.md)                                                                     |

Before starting services, check the data environment, ports, processes, and artifact locations. Run sequentially if isolation is uncertain. Never use production credentials or expand permissions independently. Retain the first actionable error and relevant logs. Distinguish environment, contract, and business failures. After fixing a failure, rerun checks according to impact. If a tool is unavailable, use a reliable alternative and report any loss of coverage. Never treat an unexecuted check as passed.

<a id="工作資源與收尾"></a>

## Workspace resources and cleanup

[Open the full guide](worktree.md).

<a id="任務延續"></a>

## Task continuity

Keep short tasks in the current session. For complex work spanning sessions or requiring handoff, prefer existing issues, authorized PRs, or task records. Create a named plan only when necessary and no suitable location exists. Place it according to the document’s primary responsibility. Follow existing tool guides for temporary diagnostic artifact retention.

Include only the information needed to resume work in a handoff.

- Goal, scope, baseline, and working branch.
- Confirmed ownership, decisions, and source links.
- Completed changes, remaining slices, and blockers.
- Commands run, exit codes, evidence locations, and coverage gaps.

When resuming, recheck the Git diff and evidence baseline to avoid repeating work backed by valid evidence. Record lasting business or architectural decisions in the source charter or current architecture specification. Keep pending issues with the conditions for taking effect at the source. Git preserves historical rationale. Keep task records from becoming a second specification.

<a id="持續改善工作環境"></a>

## Continuous improvement of the working environment

When an agent failure is reproducible, first determine whether the gap concerns navigation, semantics, tools, runtime, diagnostics, or automated enforcement. Fix the existing component closest to the cause and avoid adding repository-wide prompts.

| Gap                                    | First place to improve                                                  |
| -------------------------------------- | ----------------------------------------------------------------------- |
| Owner or entry point is hard to find   | Source charter, Domain Map, README                                      |
| Repetitive specialized work            | Existing skill or named native command                                  |
| Deterministically detectable violation | Existing architecture, type, contract, or test checks                   |
| Errors are hard to locate              | Source diagnostics, paths, rules, and original errors                   |
| Outdated documentation or graph        | Source documentation and baseline information                           |
| Slow development workflow              | Measure actual commands and stages first, then eliminate redundant work |

Keep each rule in one place close to the responsibility it governs. Limit AGENTS.md to essential constraints and navigation. Consult detailed procedures on demand. Base cleanup scope on actual problems and risks. Avoid introducing extra persistent agents, schedules, generators, or duplicate checks. Measure speed improvements under equivalent conditions and preserve all security and business checks.

<a id="官方參考"></a>

## Official references

- [Harness engineering](https://openai.com/index/harness-engineering/)
- [Rethinking skills and prompts for GPT-6 Astra](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra)
- [Codex AGENTS.md](https://developers.openai.com/codex/guides/agents-md/)
- [Codex Skills](https://developers.openai.com/codex/skills/)

## Scoped execution constraints

## Autonomous codebase governance

- **MUST** Limit review to scope. Scan globally only for repository-wide tasks or unbounded impact.
- **MUST** Trace related occurrences and affected consumers before editing. Fix the root cause at its authoritative source, then migrate all affected consumers within scope.
- **SHOULD** Prefer deterministic, repeatable semantic transformations for recurring changes.
- **MUST NOT** Directly rewrite upstream components (including `src/interfaces/shadcn/**`), vendored code or generated files during governance work. Change owned generator inputs when appropriate.
- **MUST** Complete authorized work without reconfirmation. Continue independent work around blockers.
- **MUST** Rescan the affected scope after verification. Continue until no safe actionable findings remain. If progress stalls, report unresolved risks, justified exceptions and decisions needed with evidence.

## Naming consistency

- **MUST** Define canonical internal names at the owning source and reuse them in consumers. Align filenames and named exports with the Context's domain vocabulary.
- **MUST NOT** Introduce arbitrary internal import aliases. Qualify actual name collisions by domain while preserving framework conventions, external integrations and published contracts.
- **MUST** Update generators and existing checks together before migrating consumers. Follow the [Operation naming convention](../../../scripts/operation/README.md#operation-contract-names) for Operation Contracts.
- **MUST** Name internal functions by their action and domain intent. Prefer explicit named exports. Preserve public re-exports, transport bindings and meaningful distinctions between Contexts.
- **MUST NOT** Rename framework-reserved symbols or files during naming migrations. Verify excluded paths are unchanged.

## Type safety and automated refactoring

- **MUST** Narrow untrusted values with runtime checks before use. Prefer inference, type guards and `satisfies` where applicable. Justify assertions that cannot be proved statically and preserve literal inference with `as const` when needed.
- **MUST NOT** use assertions to hide incompatible types or replace runtime validation.
- **MUST** Resolve definitions, references, collisions and expected edit counts before batch changes. Preserve wire keys, public exports and runtime behavior. Verify the resulting diff, idempotency and relevant regression tests.
- **MUST NOT** use unrestricted text replacement for symbol renames.
