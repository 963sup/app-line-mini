# Project

依[章程](CONTEXT.md)確認所有權與交付範圍，[通用語言](language.md)定義術語。跨域共同不變量見[跨域規則](../AGENTS.md)。

## 不變量

- **MUST** `Project` 必須由 `User` 或 `Organization` 擁有。
- **MUST** `Project` 具有獨立的識別碼、可見性、設定及生命週期。
- **MUST** `Project` 使用 Owner 範圍內的獨立流水編號，不與 `Repository` 共用。
- **MAY** `Project` 可以包含來自不同 `Repository` 的資源。
- **MUST** `ProjectItem` 必須隸屬於一個 `Project`。
- **MAY** `ProjectItem` 可以引用既有資源，也可以是獨立的 Draft Item。
- **MUST NOT** 在同一 `Project` 重複加入同一資源。
- **MAY** 將同一資源加入不同 `Project`。
- **MUST** `Field` 與 `View` 隸屬於 `Project`。每個 `Iteration` 隸屬於特定的 Iteration Field，並有自己的名稱與日期區間。項目的迭代值只能引用該欄位定義的迭代。[GitHub Iteration Fields](https://docs.github.com/en/issues/planning-and-tracking-with-projects/understanding-fields/about-iteration-fields)
- **MUST** `FieldValue` 必須符合對應 `Field` 的資料類型與限制。
- **MUST NOT** 因移除 `ProjectItem` 而刪除其引用的原始資源。
- **MUST NOT** 因刪除 `Project` 而影響其引用的原始資源。
- **MUST NOT** 以 `Project` 的存取權限自動擴大其引用資源的存取權限。
- **MUST** 所有存取控制統一由 `iam` 評估。

- **MUST** Project 的流水編號用於 Owner 範圍內的定位。側欄、清單與頁首以專案名稱識別 Project。
- **MUST NOT** 在專案名稱前加上 Issue 形式的 `#編號`。跨 Repository 顯示來源 Issue 時，應一併呈現來源 Repository 與 Issue 編號。
- **MUST** Repository 頁面列出的 Project 連結與 Project 收錄 Issue 分開建模。同所有者才能建立前者。後者可跨 Repository 及 Owner，依兩端權限驗證。建立或解除任一關係時，另一關係的狀態維持原樣。
- **MUST** Project 擁有排序、規劃狀態與自訂欄位。讀取來源欄位依 Repository 契約，修改來源標題、指派或關閉狀態時透過 Issue 用例並驗證相應權限。
- **MUST** 修改既有 ProjectItem 型別、儲存或查詢時，套用 [Project Item 規則](domain/project-item/AGENTS.md)。

## State Transitions

- **MUST** 關閉 Project 時從開啟中的清單移除，保留專案內容與設定供重新開啟。刪除是獨立的永久操作。兩者皆須保留被引用的原始資源。[GitHub 關閉與刪除專案](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/closing-and-deleting-your-projects)

## 驗收

待驗收：同一資源可加入兩個專案。在同一專案重送相同加入命令，最多保有一筆收錄。移除項目後，來源資源仍存在。
