# Issue 領域規則

- **Responsibility**　Issue 狀態、指派、拆解及阻擋規則。
- **Ownership**　工作狀態、結案原因、關聯合法性與提及解析。
- **Boundary**　拆解、依賴、履約追溯各有規則，跨庫條件見下方。
- **Dependencies**　繼承 Repository 與 Context 的 Domain 依賴限制。
- **Public API**　`issue.ts`、`relations.ts`、`mentions.ts`，外部經 Repository contracts。
- **Placement**　純領域模型留在此模組，I/O 與交易執行由 Application Port 及 Adapter 承接。
- **Naming**　Issue ID、庫內編號與 CloseReason。
- **Runtime**　共享純業務程式。
- **Verification**　依 Context 父層命令執行 `src/contexts/repository/tests/application/issue/manage-issue.test.ts` 及 `src/contexts/repository/tests/integration/issue/manage-issue-relations.test.ts`，核對下方狀態與並行條件。

- **MUST** Issue 隸屬於唯一的來源 Repository，穩定 ID 用於跨資源關聯，顯示編號在 Repository 範圍內解讀。Issue 自己管理內容、指派、執行、驗證、關閉及重開。
- **MUST** Sub-issue 以 Issue 到 Issue 的拆解關係表達，子項最多一個直接父項。拒絕自連與循環。重掛父項時，父項唯一和圖無環的檢查須與寫入處於同一一致性邊界，涵蓋並行提交。
- **MUST** 明確區分拆解與有方向的阻擋依賴。證據引用限定同庫。建立或附加跨庫 Sub-issue 時兩庫至少 Triage，新建時另需目的庫開 Issue 權限。以跨庫全圖驗證唯一父項、無環、每父項 100 直接子項及最多 8 層巢狀。阻擋可跨庫，驗證命令端 Triage 與對端讀取。依賴同向配對唯一，拒絕自連及循環。兩端可見性各自判斷。
- **MUST** 支援獨立開立 Issue 或引用同庫檔案版本。Issue 與同庫 Contract Item 的履約追溯關係由 Contract 維護，Issue 可依權限顯示反向追溯。
- **MUST** 解除拆解或依賴時保留兩端 Issue。關閉父項只變更父項。Issue 關閉須區分 Done、Not planned 與 Duplicate。同 Owner Project 若啟用 Issue 狀態同步且選項符合[專案項目契約](../../../project/domain/project-item/AGENTS.md)，經來源用例更新 Issue。上述操作都保留既有履約驗收。
- **MUST** 移轉採獨立命令。目標模型限開啟中、同一 Owner，兩庫都須通過移轉授權，且私有來源不得移入公開庫。維持穩定 Issue ID，目的庫核發顯示編號。庫內有效關係若因移轉失效，須先處理再提交。來源重新授權，歷史驗收維持原證據。

## 驗收

- **MUST** 驗收涵蓋跨庫掛接、解除關係、循環及並行重掛。兩筆競爭寫入不得為同一子項建立兩個父項或形成循環。
