# Feature Contract：設定個人通知狀態

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/notification/application/commands/set-notice-state.ts)
- 自動測試：[測試](../../src/contexts/notification/tests/application/set-notice-state.test.ts)
- LINE Console／真機：不適用。網站與 MINI App 使用同一 Session。

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | notification.set-notice-state；Notification 維護接收者狀態。 |
| 操作者與身分 | Session 主體必須等於通知接收者。 |
| 資源與授權 | 由 Repository 原子記錄明確的指派變更。收件匣每次以當下來源庫授權查詢。 |
| 操作入口 | 首頁 → Notifications → 來源 Issue。 |
| 能力與政策 | 使用網站／MINI App 的 Session。 |
| 輸入與驗證 | issueId、Issue 版本與接收者定位事件；read、saved 與 done 可分別設定。 |
| 狀態與完成條件 | 真正改變受指派者才寫入事件。派給同一人不重複投遞；解除後再指派是新事件。 |
| 結果與受眾 | 只有接收者可讀；標題取自目前來源。 |
| LINE 呈現 | 網站收件匣，無 LINE 訊息模板。 |
| 訊息與動作 | 無 Messaging API 派送。 |
| Webhook 接收 | 無 Webhook；指派來自來源 Issue 命令。 |
| 意圖與並行 | 同一版本及接收者唯一。重送同一欄位設定維持相同結果。 |
| 投遞重試 | 重新讀取狀態及來源。 |
| 失敗處理 | 撤權後舊事件對該使用者不可讀也不可改。 |
| 路由與 Adapter | [Server Function](../../src/contexts/notification/adapters/in/set-notice-state.functions.ts)。 |
| LINE 入口 | 網站或 MINI App 進入 Notifications。 |
| 實作與測試 | [收件匣 UI](../../src/contexts/notification/ui/notification-inbox.tsx) · [來源 Issue 命令](./repository.manage-issue.md)。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 指派與重送 | 接收者開啟收件匣、標已讀、重載、開啟來源 | 同一事件有唯一通知並保留個人狀態 | [瀏覽器](../../tests/browser/workspace-navigation.spec.ts) |
| 其他使用者或來源撤權 | 讀取、修改指定事件 | 無來源內容與狀態變更 | [Firestore Emulator 案例](../../src/contexts/notification/tests/application/set-notice-state.test.ts) |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | notification.set-notice-state · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · 接收者的 Issue 指派通知 · 當前 Session 是事件的接收者且仍能讀取來源儲存庫 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/notification/adapters/out/firestore-inbox.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | natural-key (subject, issueId, version, field) · 同一接收者與來源事件的單一欄位設定同一值，結果相同。 |

[機器契約](./notification.set-notice-state.json)
<!-- decision:end -->
