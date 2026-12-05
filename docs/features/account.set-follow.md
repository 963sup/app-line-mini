# Feature Contract：追蹤或取消追蹤使用者

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/account/application/commands/set-follow.ts)
- 自動測試：[測試](../../src/contexts/account/tests/application/set-follow.test.ts)
- LINE Console／真機：網站與 MINI App 共用登入 Session。

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | Account 維護公開摘要及追蹤關係。 |
| 操作者與身分 | 平台 Session 辨識操作者。 |
| 資源與授權 | 任何已登入使用者可讀公開摘要。每人只可設定自己發出的追蹤。 |
| 操作入口 | Profile → 公開個人檔案。 |
| 能力與政策 | 使用網站或 MINI App 登入 Session。 |
| 輸入與驗證 | profileId 定位目標，subject 保護切換 Session 的請求。 |
| 狀態與完成條件 | 讀取摘要及清單，或提交目標追蹤狀態。 |
| 結果與受眾 | 只回傳平台 User ID 與顯示名稱，關係依方向投影。 |
| LINE 呈現 | 無訊息模板。 |
| 訊息與動作 | 無對外發送。 |
| Webhook 接收 | 無 Webhook。 |
| 意圖與並行 | 每方向的兩個 ID 唯一，拒絕自我追蹤。 |
| 投遞重試 | 可重送目標狀態。 |
| 失敗處理 | 目標已刪除或身分無效時拒絕。 |
| 路由與 Adapter | [Server Function](../../src/contexts/account/adapters/in/set-follow.functions.ts)。 |
| LINE 入口 | 網站與 MINI App 的 Profile。 |
| 實作與測試 | [公開 Profile](../../src/contexts/account/ui/public-profile.tsx) · [規範](../../src/contexts/account/domain/follow/AGENTS.md)。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 其他使用者的公開檔案 | 追蹤、重載、定位與取消 | 雙向清單正確，無私人欄位 | [瀏覽器](../../tests/browser/profile.spec.ts) |
| 自我追蹤、重送或目標刪除 | 寫入後再次查詢 | 無非法或重複關係 | [持久化](../../src/contexts/account/tests/application/set-follow.test.ts) |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | account.set-follow · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · User 公開摘要與有方向的 Follow · 任何有效登入 Session 可讀公開摘要；僅可寫入自己的追蹤關係 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/account/adapters/out/firestore-follow.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | natural-key (subject, profileId) · 同一對使用者每個方向只有一筆關係，設定同一狀態可重送。 |

[機器契約](./account.set-follow.json)
<!-- decision:end -->
