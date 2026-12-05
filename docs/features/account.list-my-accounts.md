# Feature Contract：列出可進入的帳戶

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/account/application/queries/list-my-accounts.ts)
- 自動測試：[測試](../../src/contexts/account/tests/application/list-my-accounts.test.ts)
- LINE Console／真機：待驗或不適用

## 操作規則

- **MUST** 指定 Enterprise 或 Organization 的 `accountId` 時回傳本人可進入的團隊。附帶 `teamId` 但無權直接選取時回傳 403。
- **MUST** UI 用 `workspace` 與 `team` 搜尋參數保存選取。同帳戶團隊共用查詢。團隊撤權回到原帳戶，帳戶撤權回到個人帳戶。
- **MAY** 附帶 `teamId` 驗證直接選取的團隊。

## 操作決策

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | Account 擁有 account.list-my-accounts 查詢。 |
| 操作者與身分 | 使用者以 Session Cookie 送出同源 POST；伺服器解析 Principal。 |
| 資源與授權 | 本人個人帳戶與 IAM 確認的有效成員帳戶。 |
| 操作入口 | 登入後從同源 HTTP 呼叫。 |
| 能力與政策 | 沿用平台身分驗證與私人查詢入口。 |
| 輸入與驗證 | JSON 可含 accountId；指定時驗證該帳戶仍可進入，省略時列出可進入的帳戶。格式無效回傳 400。 |
| 狀態與完成條件 | 唯讀 Query，授權後讀取既有平台使用者與成員關係。 |
| 結果與受眾 | 回傳可進入帳戶的 id、名稱與類型。 |
| LINE 呈現 | 採私人 HTTP 查詢，無聊天呈現模板。 |
| 訊息與動作 | 沒有外送訊息；身分以 Session Cookie 傳遞。 |
| Webhook 接收 | 帳號查詢由 HTTP 觸發。 |
| 意圖與並行 | 重複查詢不產生寫入。 |
| 投遞重試 | 唯讀操作沒有投遞工作。 |
| 失敗處理 | 缺 Session 回傳 401，指定無成員資格的帳戶回傳 403，讀取資料前即拒絕。 |
| 路由與 Adapter | POST /api/account/list-my-accounts，入口使用 withPrincipal。 |
| LINE 入口 | 供已登入的網站或 MINI App 呼叫。 |
| 實作與測試 | [IAM 政策](../../src/contexts/iam/domain/can-enter-account.ts)與 [Account 組裝](../../src/contexts/account/composition/list-my-accounts.server.ts)。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 本人已登入 | 送出空物件 | 200，僅回傳自己的帳戶清單 | HTTP 驗收 |
| 指定未加入的組織 | 填他人 accountId 與偽造 subject | 403，無帳號資料 | HTTP 驗收 |
| Session 撤銷 | 登出後重送 | 401 | HTTP 驗收 |
| 格式錯誤 | 送出數字 accountId | 400 | HTTP 驗收 |

[HTTP 驗收](../../tests/browser/scaffold.spec.ts)

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | account.list-my-accounts · query |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · 平台帳號 · 本人帳戶或目標帳戶的有效成員 |
| API 與頁面 | POST HTTP |
| 聊天入口 | 無 |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入後查看自己的帳號 |

[機器契約](./account.list-my-accounts.json)
<!-- decision:end -->
