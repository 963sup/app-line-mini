# Feature Contract：列出個人或組織專案與可見項目

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/project/application/queries/list-my-projects.ts)
- 自動測試：[測試](../../src/contexts/project/tests/application/list-my-projects.test.ts)
- LINE Console／真機：待驗或不適用

## 操作規則

- **MUST** 接受登入者 POST 空 JSON 或 `organizationId` 至 `/api/project/list-my-projects`。以 Session 識別個人 Owner，允許組織成員讀取，建立專案限組織有效 Owner。
- **MUST** 回傳專案編號、標題、草稿、可讀來源 Issue 與可見 Repository 連結。無身分回 401，額外參數回 400。組織查詢核對已授權 Owner 的目前版本。
- **MUST** 應用內查詢用與快取鍵相同的 `expectedSubject`，Session 身分不符時拒絕讀取。
- **MUST NOT** 讓清單查詢觸發寫入或 LINE 投遞。

## 操作決策

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | Project 查詢專案、項目及導覽連結。 |
| 操作者與身分 | 登入者以 Session 識別。 |
| 資源與授權 | 目前個人或組織範圍。 |
| 操作入口 | 已登入網站或 MINI App 由 Project Query Options 呼叫 Server Function；原 HTTP 入口共用用例。 |
| 能力與政策 | 私人查詢使用同源 POST。 |
| 輸入與驗證 | 個人傳入空物件，組織傳入 organizationId。 |
| 狀態與完成條件 | 以單次唯讀查詢組合專案與項目。 |
| 結果與受眾 | 本人可讀的專案、草稿與已授權的來源摘要。 |
| LINE 呈現 | 透過網站 API 使用。 |
| 訊息與動作 | 無外送訊息。 |
| Webhook 接收 | 由 HTTP 或 Server Function 觸發。 |
| 意圖與並行 | 重送維持唯讀。 |
| 投遞重試 | 無投遞工作。 |
| 失敗處理 | 身分失效回傳 401。 |
| 路由與 Adapter | TanStack Start 的 [Server Function](../../src/contexts/project/adapters/in/list-my-projects.functions.ts) 與 HTTP adapter 共用契約解析、Session 驗證及查詢用例。 |
| LINE 入口 | 登入後可由網站或 MINI App 使用。 |
| 實作與測試 | Project 用例透過讀取介面取得資料。 |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | project.list-my-projects · query |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · 個人或組織 Project、可見 Repository 連結與 Project Item · 本人或組織成員 |
| API 與頁面 | POST HTTP、POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/project/adapters/out/firestore-project.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入後查看個人或組織專案 |

[機器契約](./project.list-my-projects.json)
<!-- decision:end -->
