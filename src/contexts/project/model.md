# Project 領域模型

## 容器與工作身分

Project 根有穩定 ID 與 Owner 內編號；名稱、生命週期及摘要可見性由專案控制。建立收據將 Owner、操作者及請求和建立結果關聯；改名或重新開啟延續原識別。刪除保留編號治理。[專案規則](domain/project/project.ts) · [生命週期](tests/integration/project/project-lifecycle.test.ts)

Item 是專案內實體。草稿持有自己的文字。轉正時同一交易建立 Repository Issue 並把原 Item 改為指向來源的關係。列出 Item 時依當前來源權限解析標題、編號及狀態；取消收錄後重送舊轉換不能重建關係。封存旗標只影響專案中的 Item。Project–Repository 導覽 Link 限同 Owner，Item 收錄可跨 Owner，兩者有獨立生命週期。[Item 模型與驗收](domain/project-item/README.md) · [導覽關係](domain/repository-link/repository-link.ts)

View 是以自身 ID 與版本維護的設定實體，Filter、Sort、Layout 為值。已接線的儲存表格視圖以版本防止過期覆寫。讀取視圖仍從有權項目構成。型別保留的版型值不代表已交付 UI。欄位、Iteration 與專案 Workflow 的目標由[交付表](CONTEXT.md#實作基準與目標模型)維護；來源 Issue 事件及建立結果歸 Repository。[View](domain/project-view/project-view.ts)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)
