# 0014 五個基礎實體如何定位？

**已採納 · 2026-12-11。** 產品方向由本次使用者要求將前述設計寫入裁決而確認；本紀錄只採納責任與設計方向，不代表候選能力已啟用或已驗收，也不裁定尚未確認的角色政策。

## 裁決與理由

User、Enterprise、Organization、Team、Repository 為產品的五個基礎治理實體（Foundational Entities），不是五個 Core Domain，也不是全部業務實體的封閉清單。
- Account 持有 User、Enterprise、Organization 三種帳戶及 Team、成員、直接 Owner 等治理事實；IAM 評估存取資格；Repository 持有來源庫及其資源歸屬。
- Organization 可獨立或隸屬 Enterprise；Team 隸屬 Enterprise 或 Organization。Repository 與 Project 的現行 Owner 限 User 或 Organization；Team 授權、企業治理與資源所有權不得混同。
- Account Model、Access Model、Resource Model 是上述責任的產品語意歸納，不新增 Context 或取代根部三個基礎模型（Business、Architecture、Technology）。
- 新增業務能力優先沿用這些治理實體；若需新增基礎實體或改變所有權種類，另行裁決。

## 生效條件與驗證方向

核對新能力的 Actor、Owner、Resource 與治理關係均有明確來源，不以 UI 層級推導所有權。

現行實作及所有權仍依來源章程；候選實施須依 [V2 架構](../../development/architecture-change-v2.md) 核定並同步生效規範。

[account 章程](../../../src/contexts/account/CONTEXT.md) · [iam 章程](../../../src/contexts/iam/CONTEXT.md) · [repository 章程](../../../src/contexts/repository/CONTEXT.md) · [Domain Map](../../../src/contexts/domain-map.md) · [決策索引](../README.md)
