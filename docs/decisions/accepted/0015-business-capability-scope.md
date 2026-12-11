# 0015 功能作用範圍與領域所有權如何分離？

**已採納 · 2026-12-11。** 產品方向由本次使用者要求將前述設計寫入裁決而確認；本紀錄只採納責任與設計方向，不代表候選能力已啟用或已驗收，也不裁定尚未確認的角色政策。

## 裁決與理由

2026-12-11 依使用者指示將治理術語校準為七種作用域，實作採納依各來源旅程的驗收證據判定。

產品治理採 User、Enterprise、Enterprise Team、Organization、Organization Team、User Repository、Organization Repository 七種作用域。Business Capability 依具名操作決定適用作用域；Owner、Actor、Audience 與 Bounded Context 各有自己的角色。
- MUST 由來源 Context 為每項能力明確定義允許的作用範圍、實際所有者、參與者、資源引用及讀寫政策；不得因具有某一 Scope 即授予操作資格。
- 個人、企業、組織、團隊、儲存庫皆可在政策核定後呈現提醒、待辦、排程；個人接收公告，其餘作用域可評估公告發布；報帳由個人申報、組織審核、儲存庫成本歸集、企業彙總，團隊不預設為財務所有者。
- 帳務以組織為主要治理範圍，個人查詢、企業彙總及儲存庫歸集為可授權視圖；報表可依具名政策在適用作用域呈現。此矩陣是產品目標，不是角色權限表或實作清冊。
- 同一業務事實僅由一個 Context 持有；跨 Scope 頁面使用來源授權查詢，不複製可獨立修改的事實。不得建立通用多型 Scope 持久化、全面路由或跨域依賴，除非具名用例證明必要且另經核定。

## 生效條件與驗證方向

每個切片須能說明來源 ID、作用範圍、權限及撤權後結果；跨範圍讀取不擴張來源授權。

現行實作及所有權仍依來源章程；候選實施須依 [V2 架構](../../development/architecture-change-v2.md) 核定並同步生效規範。

[account 章程](../../../src/contexts/account/CONTEXT.md) · [iam 章程](../../../src/contexts/iam/CONTEXT.md) · [repository 章程](../../../src/contexts/repository/CONTEXT.md) · [Domain Map](../../../src/contexts/domain-map.md) · [決策索引](../README.md)
