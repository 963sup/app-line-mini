# 0017 待辦如何避免重複工作事實？

**已採納 · 2026-12-11。** 產品方向由本次使用者要求將前述設計寫入裁決而確認；本紀錄只採納責任與設計方向，不代表候選能力已啟用或已驗收，也不裁定尚未確認的角色政策。

## 裁決與理由

待辦（Todo）首先是使用者待處理工作語意，不必然是獨立實體。
- Repository Issue 是來源工作；Project 擁有規劃、Draft Issue、Item、收錄及視圖。已有 Issue 的待辦應由來源與 Project 的授權查詢呈現，完成 Issue 必須呼叫 Repository 的正式命令。
- 個人或團隊待辦可作為跨來源視圖；若無來源且需要獨立規劃，優先評估 Project 既有草稿與項目模型。獨立 Todo 生命週期只有具名需求證明時才另行建模。
- Project 規劃狀態、個人待處理標記與 Issue 正式狀態語意不同，不互相覆寫。Interaction 已確認清單不因本裁決移交。

## 生效條件與驗證方向

驗證同一來源的識別與完成狀態一致，解除收錄不刪來源，撤權不洩漏。逐專案規劃權仍依 [0010](../README.md#decision-0010) 裁決。

現行實作及所有權仍依來源章程；候選實施須依 [V2 架構](../../development/architecture-change-v2.md) 核定並同步生效規範。

[project 章程](../../../src/contexts/project/CONTEXT.md) · [repository 章程](../../../src/contexts/repository/CONTEXT.md) · [Domain Map](../../../src/contexts/domain-map.md) · [決策索引](../README.md)
