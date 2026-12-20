---
name: domain-governance
description: 'Check app-line-mini fact ownership, RG rules and context handovers when changing business boundaries or cross-context writes.'
---

# domain-governance

1. Read AGENTS.md, src/contexts/AGENTS.md and the current sections of src/contexts/domain-map.md. Locate relevant RG rules with git grep -n 'RG-0[1-8]' -- docs src/contexts. Separate current authority from proposals.
2. Trace one command and its reread. Record each fact, invariant, sole writer, readers and published contract. Compare imports with src/contexts/context-mapping.json. Flag any second writer or policy in a channel adapter.
3. For ownership changes consult src/contexts/responsibility-transfer.md. Require evidence for cutover, replay, old writer retirement and rollback before claiming a transfer.
4. Return a table of fact, owner, evidence and discrepancy. Run focused tests for denial, concurrent writes and reread where relevant. Report unresolved decisions separately.

For a module or model decision apply the [semantic review contract](../../../src/contexts/AGENTS.md#semantic-review-contract). Compare the nearest peer and the smallest counterexample. Use the [decision inventory](../../../scripts/README.md#semantic-evidence) to distinguish registered law, supporting scenario and observed failure before proposing a transfer.

## 上線前的內部契約

零正式用戶期間，內部契約只保留現行格式。變更時同步更新呼叫端、儲存模型、測試資料、負向案例與文件，刪除被取代的入口。禁止用團隊 ID 代替建立識別碼，或以版本零補足缺失的授權。新增替代格式前須在所屬領域記錄外部契約或真實資料需求與移除條件。保留外部協定驗證、業務歷史、冪等收據與撤權保護。執行 pnpm check:dependencies 和對應測試。此規則不授權清除遠端資料。首次正式上線前重新審查資料相容策略。

Use [active models and invariants](../../../docs/domain/README.md) and [collection owners](../../../src/contexts/collections.json). Do not infer an owner from a directory.

Use the [tactical role and transaction rules](../../../src/contexts/AGENTS.md#tactical-roles-and-transaction-ownership). Compare pnpm check:domain before and after changes. Exercise denials, replay and failed commits at the calling boundary. Keep publicly observable behavior under contract tests.
