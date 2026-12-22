# Deterministic edits and semantic consolidation

<a id="確定性修改與語意收斂"></a>

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Resolve["Check symbols, references, and syntax nodes"] --> Preview["Preview the WorkspaceEdit or AST diff"]
    Preview --> Valid{"Version, scope, and match count correct?"}
    Valid -->|No| Stop["Stop and locate targets again"]
    Stop --> Resolve
    Valid -->|Yes| Apply["Apply non-overlapping edits in reverse order within each file"]
    Apply --> Verify["Recheck definitions, references, diagnostics, and consumers"]
    Verify --> Repeat{"Run the same transformation again"}
    Repeat -->|No diff or explicit rejection| Done["Check verification evidence"]
    Repeat -->|Unexpected changes remain| Stop
```

- **MUST** For automated TypeScript refactors, verify target symbols and syntax with the pinned native toolchain, preview deterministic edits, reject stale or unexpected matches and recheck affected consumers after applying.

For routine development, bug fixes, and refactoring, trace root causes, actual responsibilities, and reverse dependencies within the task scope. Enumerate the entire repository and apply consistent candidate criteria for repository-wide refactors only. Choose small, independently verifiable changes based on benefit, impact, and risk. A full scan is optional for narrower work.

Candidate analysis can identify unused or obsolete implementations, duplicated business knowledge, duplicate types or contracts, equivalent concepts with different names, re-exports or Wrappers, DTOs, and Mappers with no real responsibility, excessive abstraction, parallel data paths, unnecessary file splits, and incorrect dependency directions. Structural or textual fingerprints, short files, reference counts, and similar names only suggest candidates. Deletion or consolidation requires further evidence.

Does the candidate have a distinct, necessary responsibility? Does the same authority or an equivalent capability already exist? Who are its static and runtime consumers? Would direct reuse, deletion, or consolidation preserve all contracts and isolation boundaries? Would it actually reduce overall system complexity, loading cost, or maintenance cost?

Apply these evidence and write controls before and after editing.

- Verify the target Git branch, base SHA, worktree, and changes from other tasks. Stay within authorization. Obtain authorization before creating or switching branches or opening a PR. Read applicable local rules and record necessary baselines and the likely scope of impact.
- Prefer WorkspaceEdit. Check `changes` or `documentChanges`, the target URI, document version, negotiated position encoding (UTF-16 in tests with this version), source content, and edit ranges. Confirm operations and authorization separately for file creation, deletion, or moves. Resource operations require distinct handling from text edits.
- For AST edits or codemods, specify target nodes, resolved symbols or modules, expected match counts, original content, and required postconditions. Compute the complete diff first. Reject stale sources, out-of-scope paths, overlapping edits, and operations that fail preconditions.
- Preserve unrelated code, valid comments, and formatting. Multi-file writes lack atomicity. Use isolated, reversible changes and Git diffs. On failure, restore only changes owned by this task.
- Update affected consumers, import paths, types, generation sources, production entry points, tests, and authoritative documentation. Regenerate outputs with existing tools and avoid manual edits to generated files. Recheck Definition, References, diagnostics, and affected dependencies. Look for stale references and leftover adapter layers.
- Hold the baseline, inputs, and operations constant to confirm reproducibility. Explicitly reject edits when preconditions no longer hold.

Preserve necessary public interfaces even in short files or files containing only re-exports. Matching Port signatures alone cannot justify merging responsibilities across Contexts. Avoid superficial DRY gains through generalized Handlers, extra abstraction layers, or relaxed types. Source volume is a secondary metric. Prioritize correctness, safety, business semantics, public contracts, and architectural boundaries.

<a id="批量更名具名函式"></a>

## Batch renaming named functions

[refactor:rename](../../../../scripts/dev/dev-rename.tool.ts) uses the native Checker and AST for recurring cross-file renames. It supports a single named top-level exported function, named imports and re-exports without aliases, and direct calls. Run it from the workspace root with Git-tracked relative paths and ASCII identifiers.

The following example previews an existing case only. It grants no authorization to change this public contract.

```sh
pnpm i18n:compile
pnpm refactor:rename src/contexts/communication/domain/notification-daily-digest-digest-items.service.ts dueDigestItems selectDigestItems
```

<a id="diagram-02"></a>

```mermaid
flowchart TD
    A["Preview line numbers, UTF-16 offsets, and replacements by path in descending order within files"] --> B["Check declaration, all matches, external consumers, local rules, and contract compatibility"]
    B -->|Isolated, no concurrent writes, review passed| C["Add --apply and the preview SHA256 to the original command"]
    C --> D["Recompute the plan, check diagnostics in memory and verify each original file"]
    D -->|Unsupported reference, in-file conflict, stale digest, or diagnostic error| E["Stop with a nonzero exit code"]
    D -->|Pass| F["Apply file by file and verify as described below"]
```

The digest covers targets, original text, positions, and results. Analysis covers only TypeScript in the root tsconfig. Check dynamic keys, reflection, and external references separately. Review complex aliases, object shorthand, and other structures using the native LSP. Multi-file writes lack atomicity, so inspect the actual diff after I/O failures. Reject the old declaration after application.

For a read-only capability probe, run the preview above after generating current translations. Confirm the printed SHA256, references and unchanged Git diff; do not pass `--apply`. A preview failure blocks automated edits until the source, diagnostics or environment is corrected.
