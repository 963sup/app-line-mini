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

## 上線前的內部契約

零正式用戶期間，內部契約只保留現行格式。變更時同步更新呼叫端、儲存模型、測試資料、負向案例與文件，刪除被取代的入口。禁止用團隊 ID 代替建立識別碼，或以版本零補足缺失的授權。新增替代格式前須在所屬領域記錄外部契約或真實資料需求與移除條件。保留外部協定驗證、業務歷史、冪等收據與撤權保護。執行 pnpm check:dependencies 和對應測試。此規則不授權清除遠端資料。首次正式上線前重新審查資料相容策略。

Use the [tactical role and transaction rules](../../../src/contexts/AGENTS.md#tactical-roles-and-transaction-ownership). Compare pnpm check:domain before and after changes. Exercise denials, replay and failed commits at the calling boundary. Keep publicly observable behavior under contract tests.
