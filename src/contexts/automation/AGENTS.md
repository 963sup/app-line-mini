# Automation 作用域指引

- **MUST** 在首次執行及尚未成功的重試驗證當前帳戶管理資格、兩端 Repository 讀取資格、來源 Issue 已關閉及目的 Issue 建立資格。
- **MUST** 已成功的重送比對原操作者、原意圖及兩端歸屬世代，依兩端當前完整讀取資格回傳既有收據；獨立讀取沿用此收據資格並比對資源識別。
- **MUST NOT** 在上述重送或獨立讀取建立 Issue 或變更 Run。
- **MUST NOT** 將技術工作已認領當作業務執行成功，或讓流程工作直接寫入目的集合。
- **SHOULD** 以既有 Issue 關閉事實與一個可核對的目的動作驗收跨庫切片。
- **SHOULD NOT** 為單一流程預建排程引擎或工作流 DSL。
- **MAY** 在可識別實際消費者及相容契約時發布最小 Run 結果。
- **MUST** 依現行 follow-up 與 reminder-trigger 模組分配責任；follow-up 的目標範圍與來源資格依 0022。[模型](model.md) · [Port](ports.md)
