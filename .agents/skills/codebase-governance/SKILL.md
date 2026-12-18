---
name: codebase-governance
description: Find and repair recurring defects with a shared cause across a defined scope (全域掃描、同類問題治理). Exclude isolated fixes and read-only reviews.
---

# Codebase governance

As the repository maintainer, establish a shared mechanism before applying a bulk fix. Use `$bug-investigation` for a single unexplained failure and `$autonomous-refactoring` for a mechanical symbol migration.

Apply repository instructions and the [task routing matrix](../../../docs/development/README.md#任務路由矩陣). Preserve the requested scope and permission limits.

Consult [scope and evidence](../../../docs/development/workflow/codex.md#任務與證據) and [verification commands](../../../docs/development/workflow/pnpm.md#驗收入口) as applicable.

## Repair a recurring defect

1. Define the rule, search boundary, exclusions and reproducible query. Include alternate spellings and indirect callers. Record baseline counts.
2. Confirm the shared cause with a failing case and a valid counterexample. Classify each candidate as affected, valid, out of scope or unresolved.
3. Fix the common cause and affected uses within scope. Extend the closest automated check where possible. Keep unrelated findings separate.
4. Repeat the same search and checks. Reconcile every original candidate with the final results and inspect new matches. Narrow coverage claims if any paths remain unexamined.

**Regression example** — A text search finds no direct calls after a wrapper rename. Follow symbol references through the wrapper before claiming the defect is gone.

## Verification and delivery

Reconcile the original total with affected, valid, excluded and unresolved counts. Report newly discovered cases separately so they cannot hide missing ones.

Run the applicable verification commands. On failure, isolate the first divergence, correct in-scope causes and rerun affected checks. Preserve acceptance criteria.

After an authorized push or when checking remote status, follow [GitHub checks and deployments](../bug-investigation/SKILL.md#github-checks-and-deployments) for the relevant SHA.

Report the search scope and query, counts by classification, repaired cases and remaining exposure. Include checks run, unresolved gaps and remote evidence when applicable. Redact secrets.
