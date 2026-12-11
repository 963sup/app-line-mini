# Project 開發指引

- **MUST** 修改收錄、封存或視圖時，以兩種來源讀權驗證明細與計數，保留 Item 身分。
- **MUST** 草稿轉正涵蓋並發成功與解除收錄後重送，查 Project 管理資格與目的 Repository 的 Issue 建立資格，以非目的 Owner 的合格協作者及僅摘要讀者作對照。
- **MUST** 持久關係使用 Item 與來源識別；Issue 標題、編號及狀態只在讀取時依觀看者的來源資格解析。[模型](model.md) · [Port](ports.md)
- **MUST** 專案收錄與庫導覽連結依 [Resource Relationship](../domain-map.md#resource-relationship) 保持獨立，逐筆驗證來源 Issue 明細及目標庫當前讀權。
- **MUST** 保持 Project 獨立歸屬 User 或 Organization；多庫來源以穩定 Issue ID 區分同號 Issue，欄位定義歸 Project，值歸 Item；涉及欄位或投影時驗證多庫、跨 Owner、來源撤權、同一 Issue 的跨 Project 值隔離及來源存續。
- **MUST NOT** 以 Repository ID 限制 Project 容器，或以導覽 Link 作為收錄前置條件。
