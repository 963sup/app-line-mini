# Project 通用語言

## 核心詞義與易混淆概念

| 詞彙           | 適用語意                         |
| -------------- | -------------------------------- |
| Inclusion 收錄 | 專案與來源間的關係。             |
| Item 專案項目  | 在專案內持續識別，轉正時仍保留。 |
| Draft 草稿     | 未引用正式工作前的自有內容。     |
| Field 欄位     | 專案定義的資料維度，值屬於項目。 |
| View 視圖      | 同一組可見項目的呈現規則。       |

## 用語對照與操作語境

操作 （封存 Item）→ 只改專案呈現；操作 （關閉 Project）→ 改變容器生命週期；操作 （轉正）→ 草稿取得來源庫 Issue，保留 project item ID；操作 （解除收錄）→ 只解除收錄關係。

- Project 是 Owner 名下獨立編號的專案，可跨 Repository 組織工作。
- Draft Item 的內容由 Project 維護。Issue 收錄以穩定 ID 參照來源，來源內容與權限由 Repository 維護。
- Repository 導覽連結與 Issue 收錄是獨立關係，各有建立及解除操作。

- Draft Issue 是專案草稿內容；現有傳輸標記為 `kind: draft`。Project Item ID 定位專案中的收錄，Issue ID 定位來源。
- View 保存版型、篩選（Filter）與排序（Sort）設定。看板依同一專案的單選或迭代欄位分組（Group）。Iteration 是指定迭代欄位中的時段。

- 容器公開摘要包含顯示標題。Owner 依版本變更可見性，私人是初始狀態。

專案項目、已儲存視圖與來源庫關聯的實作語意及來源規則見[業務模組](../domain/project-planning-project-item.model.ts)與[章程](CONTEXT.md)。

**已解析項目**是給當前讀者的 Project Item 結果；其中的 Issue 標題和關閉原因由 Repository 供應。**導覽連結**以 Project 和 Repository 成對識別；解除它與移除單筆收錄是不同動作。

**收錄（Inclusion）**是專案內 Item 與來源 Issue 的持久關係；**已解析項目（Projected Item）**是當前觀看者可見的 Item 與來源欄位。同一 Item 可在撤權後暫時不出現在結果中。

- Project Field 是專案自有的型別化欄位定義；Field Value 是單一 Item 在該 Field 的版本化取值，不是 Repository Issue 欄位。Single select 使用欄位內 Option ID，不以選項名稱定位。

- Table、Board、Roadmap 與 Matrix 是 Project View 的版型，共用 Project Item。Date Field 是項目的規劃日期；Iteration 是規劃週期，不會觸發執行。Status 使用 Project 自有的單選選項，不推定 Issue 結案。獨立 ProjectTask 在等價草稿生命週期與遷移驗收前保持原責任。

Status 是具有 `status` 角色的 Project 單選欄位，描述 Item 在該專案的規劃狀態。來源 Issue 的開關狀態及結案原因由 Repository 維護。

**Current · project** — Qualify overloaded terms by the decision and its source before renaming symbols. [Target and transfer conditions](../../responsibility-transfer.md) · [L2 review](../AGENTS.md)
