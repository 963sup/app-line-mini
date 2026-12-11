# 0021 跨域功能如何統一治理、通知與報表？

**已採納 · 2026-12-11。** 產品方向由本次使用者要求將前述設計寫入裁決而確認；本紀錄只採納責任與設計方向，不代表候選能力已啟用或已驗收，也不裁定尚未確認的角色政策。

## 裁決與理由

業務操作遵循 Actor、Resource、Action、Authorization、Policy、State、Event：Account 提供身分與治理事實，IAM 判定當前操作資格，來源 Context 裁決政策與狀態並發布已成立事件。
- Notification 管理通知投遞，Automation 管理經核定的流程及委派，Analytics 管理經核定的跨來源指標口徑與衍生結果；三者不得替代來源寫入或繞過來源授權。
- 報表須區分來源事實、指標口徑與查詢範圍；財務金額的權威在 Finance（正式啟用後），合約與工作等仍在各來源。明細、計數、快取、匯出及通知重查當前資格，不以聚合規避權限。
- LINE、HTTP、RPC 與 UI 是入口；同一動作共用正式用例。跨域使用已登記的公開契約或事件，不直接匯入私有模型或寫入他域資料。
- 依現行章程與 V2 生效矩陣分切交付；禁止以本裁決直接擴大依賴、啟用候選、遷移資料或引入通用平台框架。

## 生效條件與驗證方向

每個切片依風險驗證正式入口、來源一致性、拒絕、撤權及必要的重送。既有 [0006](../README.md#decision-0006)、[0007](../README.md#decision-0007)、[0013](../README.md#decision-0013) 的具體政策仍待裁決。

現行實作及所有權仍依來源章程；候選實施須依 [V2 架構](../../development/architecture-change-v2.md) 核定並同步生效規範。

[iam 章程](../../../src/contexts/iam/CONTEXT.md) · [analytics 章程](../../../src/contexts/analytics/CONTEXT.md) · [automation 章程](../../../src/contexts/automation/CONTEXT.md) · [notification 章程](../../../src/contexts/notification/CONTEXT.md) · [Domain Map](../../../src/contexts/domain-map.md) · [決策索引](../README.md)
