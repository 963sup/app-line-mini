# Feature Contract：列出 Repository 的 Issues

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/repository/application/queries/list-issues.ts)
- 自動測試：[測試](../../src/contexts/repository/tests/application/list-issues.test.ts)
- LINE Console／真機：待驗或不適用

## 操作規則

- **MUST** 以同源 Session POST `/api/repository/list-issues`，輸入 `repositoryId`。個人擁有者或目前組織成員可讀。目標不存在或不可見皆回傳 404。回傳依庫內編號倒序的 Issues 及目前操作者是否可管理。讀取無寫入。
- **MUST** 驗收拒絕未指定 Repository 的查詢。跨庫收錄不影響這份來源清單。
- **MUST** 應用內的查詢及寫入攜帶 `expectedSubject`。Session 與畫面身分不符時回傳 forbidden。
- **MAY** 正式 HTTP 用戶端可省略 `expectedSubject`，仍以 Session 驗證身分。

## 操作決策

| 決策 | 操作定義 |
| --- | --- |
| 操作與所有者 | `repository.list-issues` · Repository · 讀取來源庫的 Issues。用例見上方連結。 |
| 操作者與身分 | 使用者從介面操作或透過同源 HTTP 呼叫。平台 Session 驗證操作者。 |
| 資源與授權 | 由來源 Repository 的當下讀取政策決定可見性。 |
| 操作入口 | 展開 Repository 的 Issue 區域。 |
| 能力與政策 | 使用既有平台 Session 和來源授權。此操作無需 LINE 專用能力。 |
| 輸入與驗證 | 以 repositoryId 定位來源庫。缺少識別時拒絕。讀取失敗可重試。 |
| 狀態與完成條件 | Query。依來源庫內的編號排序回傳，無寫入。 |
| 結果與受眾 | 只回傳來源 Issue 清單及操作者是否可管理。 |
| LINE 呈現 | 使用網站或已登入的 MINI App。無 LINE 呈現模板。 |
| 訊息與動作 | 僅同源 HTTP 回應。無訊息投遞與 action token。 |
| Webhook 接收 | 無 Webhook 入口。跨入口重送由本操作的識別與版本規則處理。 |
| 意圖與並行 | 相同輸入可以重送。每次均重新驗證來源讀取權。 |
| 投遞重試 | 無訊息外送。回應遺失時依本操作的重送或重讀規則確認。 |
| 失敗處理 | 來源不存在或不可見時回傳 404，避免揭露來源存在。 |
| 路由與 Adapter | [POST /api/repository/list-issues](../../src/routes/api/repository/list-issues.ts) 透過 HTTP adapter 驗證並分派。 |
| LINE 入口 | 登入後使用網站或 MINI App。無群組、Messaging API 或 Rich Menu 入口。 |
| 實作與測試 | [組裝與依賴](../../src/contexts/repository/composition/list-issues.server.ts)承接頁首用例。驗收見頁首測試。 |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | repository.list-issues · query |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · 列出 Repository 的 Issues · 來源 Repository 成員或本人 |
| API 與頁面 | POST HTTP |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/repository/adapters/out/firestore-issue.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |

[機器契約](./repository.list-issues.json)
<!-- decision:end -->
