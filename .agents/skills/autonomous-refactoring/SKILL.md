---
name: autonomous-refactoring
description: Preserve existing behavior during a scoped rename, move or structural rewrite (等價重構、符號搬移). Exclude changes to expected outcomes.
---

# Autonomous refactoring

As the refactoring engineer, follow symbol identity across files. A large rename stays here. Route a confirmed dependency violation to `$architecture-governance` and a recurring defect with a shared cause to `$codebase-governance`.

Apply repository instructions and the [task routing matrix](../../../docs/development/README.md#任務路由矩陣). Preserve the requested scope and permission limits.

Consult [semantic edits](../../../docs/development/tooling/typescript-native/refactoring.md) and [verification commands](../../../docs/development/workflow/pnpm.md#驗收入口) as applicable.

## Preserve observable behavior

1. List definitions, callers, exports and dynamic references. Capture baseline outputs, errors, ordering and side effects for representative inputs.
2. Set an expected edit set and count. Use pinned symbol references for renames and typed AST operations for structural changes. Inspect ambiguous matches individually.
3. Compare actual edits with the expected set. Stop batch edits on a mismatch and reconcile missing or extra targets. For repeatable transforms, verify a second dry run produces no diff.
4. Run type checks and affected regression tests against the baseline. Investigate any behavior change before continuing. Route intentional contract changes to feature development.

**Regression example** — Two modules export the same name. A rename must update aliases of the target and leave the unrelated export and its callers untouched.

## Verification and delivery

Pair each affected public entry point with its before/after observation. Flag untested dynamic references and unexplained differences.

Run the applicable verification commands. On failure, isolate the first divergence, correct in-scope causes and rerun affected checks. Preserve acceptance criteria.

After an authorized push or when checking remote status, follow [GitHub checks and deployments](../bug-investigation/SKILL.md#github-checks-and-deployments) for the relevant SHA.

Report the preserved contract, expected and actual edits, repeatability evidence and behavior comparisons. Include checks run, unresolved gaps and remote evidence when applicable. Redact secrets.
