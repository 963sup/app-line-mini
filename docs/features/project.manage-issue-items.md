# Feature Contract：收錄及移除 Project 的 Issue

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/project/application/commands/manage-issue-items.ts)
- 自動測試：[測試](../../src/contexts/project/tests/application/manage-issue-items.test.ts)
- LINE Console／真機：待驗或不適用

## 操作規則

- **MUST** Server Function 與同源 POST `/api/project/manage-issue-items` 共用 Session 驗證、輸入解析及用例。輸入包含 `projectId`。[輸入 Schema](schemas/project.manage-issue-items.input.schema.json)
- **MUST** `add` 接受 `issueId`，檢查 Project 管理與來源 Issue 讀權，並以交易保護收錄配對唯一。重送回傳同一收錄 ID。
- **MAY** 收錄不同 Owner 的來源 Repository Issue。
- **MUST** `remove` 接受 Project 內的 `itemId`。即使來源撤權，Project 管理者仍可解除已知收錄。回傳操作狀態且保留來源 Issue。
- **MUST** 清單同時驗證 Project 與來源讀權，來源撤權後隱藏項目。Repository 導覽連結與收錄分開處理。
- **MUST** 驗收跨 Owner 收錄、並行重送、撤權與解除後來源保留。

## 操作決策

| 決策 | 操作定義 |
| --- | --- |
| 操作與所有者 | `project.manage-issue-items` · Project · 收錄及解除來源 Issue。用例見上方連結。 |
| 操作者與身分 | 使用者從介面操作或透過同源 HTTP 呼叫。平台 Session 驗證操作者。 |
| 資源與授權 | Project 個人擁有者或有效組織 Owner。收錄另查來源 Repository 的當下讀取權。 |
| 操作入口 | Project 項目與來源 Issue 的操作介面。 |
| 能力與政策 | 使用既有平台 Session 和來源授權。此操作無需 LINE 專用能力。 |
| 輸入與驗證 | 添加輸入 projectId 與 issueId。解除輸入 projectId 與 itemId。重新載入 Project 清單確認結果。 |
| 狀態與完成條件 | Command。提交收錄或解除後回應。原始 Issue 及其歸屬保留。 |
| 結果與受眾 | 收錄成功回傳收錄 ID。解除成功只回報狀態。 |
| LINE 呈現 | 使用網站或已登入的 MINI App。無 LINE 呈現模板。 |
| 訊息與動作 | 使用同源 HTTP 或 Server Function 回應。無訊息投遞與 action token。 |
| Webhook 接收 | 無 Webhook 入口。跨入口重送由本操作的識別與版本規則處理。 |
| 意圖與並行 | 同一 Project 與來源 Issue 的並行收錄只保留一筆。以同一 itemId 解除不影響其他項目。 |
| 投遞重試 | 無訊息外送。回應遺失時依本操作的重送或重讀規則確認。 |
| 失敗處理 | 授權不足或來源不可見時拒絕收錄。既知收錄可由 Project Owner 解除。 |
| 路由與 Adapter | [POST /api/project/manage-issue-items](../../src/routes/api/project/manage-issue-items.ts) 與 [Server Function](../../src/contexts/project/adapters/in/manage-issue-items.functions.ts) 共用解析及分派。 |
| LINE 入口 | 登入後使用網站或 MINI App。無群組、Messaging API 或 Rich Menu 入口。 |
| 實作與測試 | [組裝與依賴](../../src/contexts/project/composition/manage-issue-items.server.ts)承接頁首用例。驗收見頁首測試。 |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | project.manage-issue-items · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · 收錄及移除 Project 的 Issue · Project 有效 Owner，收錄另需來源讀取權 |
| API 與頁面 | POST HTTP、POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/project/adapters/out/firestore-project.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | natural-key (projectId, issueId) · 同一 Project 只收錄一筆來源 Issue；解除只移除指定收錄 ID |

[機器契約](./project.manage-issue-items.json)
<!-- decision:end -->
