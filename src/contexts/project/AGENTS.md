# project

- **Responsibility**　專案容器、項目收錄、草稿、視圖與 Repository 導覽連結。
- **Ownership**　專案及規劃資料由 Project 保存，Issue 內容與來源權限由 Repository 維護。
- **Boundary**　導覽連結與跨庫收錄獨立，目標欄位、Board、Roadmap、Workflow 的交付狀態以章程核對。
- **Dependencies**　依[Context 共通依賴](../AGENTS.md)。
- **Public API**　`contracts/client.ts`、`application.ts`、`persistence.ts` 與 `operations/`，目前無跨 Context 的 `contracts/index.ts`。
- **Placement**　容器、project-item、project-view、repository-link 各自放置模型、用例與 Port。
- **Naming**　依本目錄 [language.md](language.md) 與父層構件規則。
- **Runtime**　繼承 Context 的共享業務核心與 Port 注入約束。
- **Verification**　依 [CONTEXT.md](CONTEXT.md) 選正式入口與測試，命令依父層 Verification。

依[章程](CONTEXT.md)確認所有權與交付範圍，[通用語言](language.md)定義術語。跨域共同不變量見[跨域規則](../AGENTS.md)。

## 不變量

- **MUST** `Project` 必須由 `User` 或 `Organization` 擁有。
- **MUST** `Project` 具有獨立的識別碼、可見性、設定及生命週期。
- **MUST** `Project` 使用 Owner 範圍內的獨立流水編號，不與 `Repository` 共用。
- **MUST** `ProjectItem` 必須隸屬於一個 `Project`。
- **MUST** 區分引用來源資源的 ProjectItem 與獨立的 Draft Item。
- **MUST** `Field` 與 `View` 隸屬於 `Project`。每個 `Iteration` 隸屬於特定的 Iteration Field，並有自己的名稱與日期區間。項目的迭代值只能引用該欄位定義的迭代。[GitHub Iteration Fields](https://docs.github.com/en/issues/planning-and-tracking-with-projects/understanding-fields/about-iteration-fields)
- **MUST** `FieldValue` 必須符合對應 `Field` 的資料類型與限制。

## 專案與來源資源

- **MUST** Project 的流水編號用於 Owner 範圍內的定位。側欄、清單與頁首以專案名稱識別 Project。
- **MUST** Repository 頁面列出的 Project 連結與 Project 收錄 Issue 分開建模。同所有者才能建立前者。後者可跨 Repository 及 Owner，依兩端權限驗證。建立或解除任一關係時，另一關係的狀態維持原樣。
- **MUST** Project 擁有排序、規劃狀態與自訂欄位。讀取來源欄位依 Repository 契約，修改來源標題、指派或關閉狀態時透過 Issue 用例並驗證相應權限。
- **MUST** 跨 Repository 顯示來源 Issue 時，同時呈現來源 Repository 與 Issue 編號。
- **MUST NOT** 在專案名稱前加上 Issue 形式的 `#編號`。

項目識別、儲存、查詢及移除見 [Project Item 規則](domain/project-item/AGENTS.md)。

## 生命週期

- **MUST** 關閉 Project 時從開啟中的清單移除，保留專案內容與設定供重新開啟。刪除是獨立的永久操作。兩者皆須保留被引用的原始資源。[GitHub 關閉與刪除專案](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/closing-and-deleting-your-projects)
