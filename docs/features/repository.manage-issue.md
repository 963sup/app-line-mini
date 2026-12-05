# Feature Contract：開立、指派與管理 Issue 狀態

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/repository/application/commands/manage-issue.ts)
- 自動測試：[測試](../../src/contexts/repository/tests/application/manage-issue.test.ts)
- LINE Console／真機：待驗或不適用

## 操作規則

- **MUST** 以同源 Session POST `/api/repository/manage-issue`，每次提供來源 `repositoryId`。
- **MUST** `create` 使用 `title` 和 `requestId`。個人擁有者或組織成員可建立。同一操作者、來源庫、請求識別與標題重送取得同一筆 Issue。重用請求識別但更動標題回傳 409。
- **MUST** `assign` 使用 `id`、`expectedVersion` 與 `assigneeId`。有指派對象時檢查其來源庫資格。
- **MAY** `assign` 傳 `assigneeId: null` 解除指派。
- **MUST** `close` 使用 `id`、`expectedVersion` 與 `reason`（completed、not_planned、duplicate）。`reopen` 使用 `id` 和 `expectedVersion`。
- **MUST** 指派、結案與重開限個人擁有者或組織有效 Owner。非法狀態轉移或過期版本回傳 409。Repository 若仍有 Issue，刪除回傳衝突。
- **MUST** 寫入同庫時以資料庫保護編號唯一。工作狀態由來源 Issue 持有。
- **MUST** 應用內的查詢及寫入攜帶 `expectedSubject`。Session 與畫面身分不符時回傳 forbidden。
- **MAY** 正式 HTTP 用戶端可省略 `expectedSubject`，仍以 Session 驗證身分。

## 操作決策

| 決策 | 操作定義 |
| --- | --- |
| 操作與所有者 | `repository.manage-issue` · Repository · 開立、指派、關閉及重開 Issue。用例見上方連結。 |
| 操作者與身分 | 使用者從介面操作或透過同源 HTTP 呼叫。平台 Session 驗證操作者。 |
| 資源與授權 | 開立需要來源讀取權。指派與狀態變更需要個人擁有者或有效組織 Owner。 |
| 操作入口 | 來源 Repository 的 Issue 清單。 |
| 能力與政策 | 使用既有平台 Session 和來源授權。此操作無需 LINE 專用能力。 |
| 輸入與驗證 | 以 repositoryId 定位來源。開立傳 title 與 requestId。其餘操作傳 id 與 expectedVersion，再依操作提供欄位。 |
| 狀態與完成條件 | Command。持久層提交開立、指派或狀態轉移後回傳 Issue。 |
| 結果與受眾 | 只向具權操作者回傳來源 Issue 的當下資料。 |
| LINE 呈現 | 使用網站或已登入的 MINI App。無 LINE 呈現模板。 |
| 訊息與動作 | 僅同源 HTTP 回應。無訊息投遞與 action token。 |
| Webhook 接收 | 無 Webhook 入口。跨入口重送由本操作的識別與版本規則處理。 |
| 意圖與並行 | 開立重送採 requestId 和原輸入。同庫並行開立各有不重複的編號。異動採版本比對。 |
| 投遞重試 | 無訊息外送。回應遺失時依本操作的重送或重讀規則確認。 |
| 失敗處理 | 失去權限時拒絕異動。重用請求識別但更動標題、非法轉移或版本衝突回傳 409。 |
| 路由與 Adapter | [POST /api/repository/manage-issue](../../src/routes/api/repository/manage-issue.ts) 透過 HTTP adapter 驗證並分派。 |
| LINE 入口 | 登入後使用網站或 MINI App。無群組、Messaging API 或 Rich Menu 入口。 |
| 實作與測試 | [組裝與依賴](../../src/contexts/repository/composition/manage-issue.server.ts)承接頁首用例。驗收見頁首測試。 |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | repository.manage-issue · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · 開立、指派與管理 Issue 狀態 · 來源 Repository 成員可開立，有效 Owner 可指派、關閉及重開 |
| API 與頁面 | POST HTTP |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/repository/adapters/out/firestore-issue.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | intent-key (requestId) · 建立重送固定 ID；其餘寫入比對 Issue 版本 |

[機器契約](./repository.manage-issue.json)
<!-- decision:end -->
