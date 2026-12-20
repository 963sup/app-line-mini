---
name: architecture-governance
description: Repair confirmed ownership, import or runtime call-order violations (架構治理、跨界依賴、責任歸屬). Exclude read-only reviews.
---

# Architecture governance

As the architecture reviewer, trace who makes the decision and who can bypass it. If only a symptom is known, start with `$bug-investigation`. For review-only work, report the disputed edge and evidence without editing.

Apply repository instructions and the [task routing matrix](../../../docs/development/README.md#任務路由矩陣). Preserve the requested scope and permission limits.

Consult [Domain Map](../../../src/contexts/domain-map.md) and [architecture matrix](../../../docs/development/architecture.md#跨邊界依賴矩陣) as applicable.

## Trace a confirmed boundary violation

1. Identify the disputed fact or invariant, its source charter, owner and consumers. Record the actual import path and runtime call order separately.
2. Compare both paths with the matrix. Identify the first forbidden edge or duplicated decision. If ownership is unresolved, report the competing evidence before moving responsibility.
3. Repair the decision at its owner. Expose the smallest inward contract needed, migrate callers and remove obsolete paths after checking references.
4. Run the applicable dependency and contract checks. Verify allowed and denied calls through each changed entry point. Trace the final dependency direction, state and side effects. Record missing regression coverage.

**Regression example** — An adapter now imports an allowed port but still decides eligibility. Keep the violation open until the source use case enforces the rule.

## Verification and delivery

For each repaired edge, show the enforcing use case and a denied call. Mark any caller that still bypasses the owner as open.

Run applicable [verification commands](../../../docs/development/workflow/pnpm.md#驗收入口). On failure, isolate the first divergence, correct in-scope causes and rerun affected checks. Preserve acceptance criteria.

After an authorized push or when checking remote status, follow [GitHub checks and deployments](../bug-investigation/SKILL.md#github-checks-and-deployments) for the relevant SHA.

Report the owning rule, before and after paths, migrated callers and outstanding handovers. Include checks run, unresolved gaps and remote evidence when applicable. Redact secrets.

- **MUST** Check [Platform admission](../../../docs/architecture/adr/0007-platform.md) against the actual command, commit participants and negative tests before moving a shared capability.

## 上線前的內部契約

零正式用戶期間，內部契約只保留現行格式。變更時同步更新呼叫端、儲存模型、測試資料、負向案例與文件，刪除被取代的入口。禁止用團隊 ID 代替建立識別碼，或以版本零補足缺失的授權。新增替代格式前須在所屬領域記錄外部契約或真實資料需求與移除條件。保留外部協定驗證、業務歷史、冪等收據與撤權保護。執行 pnpm check:dependencies 和對應測試。此規則不授權清除遠端資料。首次正式上線前重新審查資料相容策略。

Check the registered prefix against the [model and invariants](../../../docs/domain/README.md). Follow the [Context layout](../../../src/contexts/ARCHITECTURE.md#現行目錄) for business modules, directional ports and adapters.

Use the [tactical role and transaction rules](../../../src/contexts/AGENTS.md#tactical-roles-and-transaction-ownership). Compare pnpm check:domain before and after changes. Exercise denials, replay and failed commits at the calling boundary. Keep publicly observable behavior under contract tests.
