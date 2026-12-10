# 0018 報帳與帳務如何跨治理範圍？

**已採納 · 2026-12-11。** 產品方向由本次使用者要求將前述設計寫入裁決而確認；本紀錄只採納責任與設計方向，不代表候選能力已啟用或已驗收，也不裁定尚未確認的角色政策。

## 裁決與理由

Finance 是正式 Expense Claim、核銷決定及未來結算證明的目標所有者，而非 Repository。
- User 是申報 Actor；Organization 為建議的費用責任及核銷治理範圍；Repository 是可選成本歸集引用；Team 是可選執行關係；Enterprise 可依授權彙總。此方向不預先決定法律責任主體或核准角色。
- 收據可引用 Repository File 或經核定的 Content 固定版次；Contract 仍擁有合約義務及履約。聊天確認的金額不是正式財務核准或付款。
- 核准、實際結算、帳務及財務報表的語意須分開；Analytics 消費授權摘要，不成為核准金額權威。禁止各 Scope 複製報帳資料或僅以團隊／庫讀權取得敏感財務明細。

## 生效條件與驗證方向

首個切片依 Finance 章程及 [0003](../README.md#decision-0003)，明確裁決責任人、核准資格、幣別、收據保存與異常處置；不提前啟用付款或總帳。

現行實作及所有權仍依來源章程；候選實施須依 [V2 架構](../../development/architecture-change-v2.md) 核定並同步生效規範。

[finance 章程](../../../src/contexts/finance/CONTEXT.md) · [contract 章程](../../../src/contexts/contract/CONTEXT.md) · [repository 章程](../../../src/contexts/repository/CONTEXT.md) · [analytics 章程](../../../src/contexts/analytics/CONTEXT.md) · [Domain Map](../../../src/contexts/domain-map.md) · [決策索引](../README.md)
