# Project 開發指引

- 修改收錄、封存或視圖時，以兩種來源讀權驗證明細與計數，保留 Item 身分。
- 草稿轉正必須涵蓋並發成功與解除收錄後重送，並查 Project 管理資格與目的 Repository 的 Issue 建立資格。用非目的 Owner 的合格協作者及僅摘要讀者作對照。
- 持久關係使用 Item 與來源識別；Issue 標題、編號與狀態只在讀取時依觀看者的來源資格解析。 [模型](model.md) · [Port](ports.md)
- 專案收錄與庫導覽連結依 [Resource Relationship](../domain-map.md#resource-relationship) 保持獨立；逐筆驗證來源 Issue 明細及目標庫的當前讀權。

- MUST 保持 Project 獨立歸屬 User 或 Organization；不得以 Repository ID 限制 Project 容器。多庫來源以穩定 Issue ID 區分同號 Issue；欄位定義歸 Project，值歸 Item。涉及欄位或投影時，須驗證多庫、跨 Owner、來源撤權、同一 Issue 的跨 Project 值隔離及來源存續。導覽 Link 不得作為收錄前置條件。
