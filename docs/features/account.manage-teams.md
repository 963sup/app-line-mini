# Feature Contract：建立團隊與設定團隊歸屬

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/account/application/commands/manage-teams.ts)
- 自動測試：[測試](../../src/contexts/account/tests/application/manage-teams.test.ts)
- LINE Console／真機：待驗或不適用

## 操作規則

- **MUST** 同源 POST 至 `/api/account/manage-teams` 時驗證帳戶有效 Owner，並解析 `accountId`、`expectedVersion` 與 `action`。
- **MUST** `create` 接受 `name` 及由帳戶 ID、斜線與小寫 UUID 組成的 `teamId`。建立者成為首位團隊成員。僅 Organization Team 可選同組織的現有父團隊，建立後固定歸屬及父團隊。
- **MAY** `create` 對 Organization Team 接受 `parentTeamId`。
- **MUST** `affiliate` 接受 `enterpriseId` 並確認雙方有效 Owner 後建立單一 Enterprise 歸屬。`link` 接受旗下 Enterprise 的 `teamId`，核對兩端 Owner 及版本，保留原企業管理權。
- **MUST** 成功回傳版本。身分或權限失效回傳 401 或 403，無效輸入回傳 400，版本衝突回傳 409。

## 操作決策

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | account.manage-teams |
| 操作者與身分 | 已登入的帳戶 Owner，以 Session 解析操作者。 |
| 資源與授權 | 原帳戶的有效 Owner；跨帳戶關係需同時擁有雙方。 |
| 操作入口 | 網站或 LINE MINI App 使用同源 HTTP。 |
| 能力與政策 | 使用私人 Command 與既有帳戶版本。 |
| 輸入與驗證 | 見上方輸入欄位與動作。 |
| 狀態與完成條件 | 通過授權與版本檢查後原子提交。 |
| 結果與受眾 | 僅向操作者傳回狀態與新版本。 |
| LINE 呈現 | 沿用已驗證的 LINE Session，本操作沒有聊天模板。 |
| 訊息與動作 | 無訊息投遞。 |
| Webhook 接收 | 無 webhook 入口。 |
| 意圖與並行 | 相同帳戶版本至多成功寫入一次。 |
| 投遞重試 | 讀取最新版本並確認狀態。 |
| 失敗處理 | 未登入、未授權或版本衝突會拒絕寫入。 |
| 路由與 Adapter | POST /api/account/manage-teams 由 Feature Generator 註冊。 |
| LINE 入口 | 網站與 MINI App 共用同源 Session；不使用對話或 Rich Menu。 |
| 實作與測試 | 見上方用例、測試及 [團隊切換驗收](../../tests/browser/team-switcher.spec.ts)。 |

支援團隊更名與刪除，也可解除企業團隊連結及組織的企業歸屬。 [資源生命週期](../architecture/resource-lifecycle.md)

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | account.manage-teams · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · 指定帳戶的團隊 · 帳戶有效 Owner |
| API 與頁面 | POST HTTP |
| 聊天入口 | 無 |
| Rich Menu | 無 |
| 受眾與降級 | actor · 重新讀取帳戶版本與成員資格後再試 |
| 冪等策略 | natural-key (accountId, expectedVersion) · 同一帳戶的預期版本最多成功變更一次 |

[機器契約](./account.manage-teams.json)
<!-- decision:end -->
