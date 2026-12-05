# Feature Contract：登錄已生效合約與各履約標的

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/contract/application/commands/write-contract.ts)
- 自動測試：[測試](../../src/contexts/contract/tests/application/write-contract.test.ts)
- LINE Console／真機：不適用

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | Contract：登錄已生效合約及一項或多項履約標的。 |
| 操作者與身分 | 由 Repository 頁面發起，可信身分來自伺服器工作階段。 |
| 資源與授權 | 合約歸屬唯一 Repository。須為有效 Owner，來源庫須開放寫入。 |
| 操作入口 | Repository 的 Contracts 頁籤及詳情，使用瀏覽器介面。 |
| 能力與政策 | LINE 聊天能力不適用。操作依來源 Repository 授權。 |
| 輸入與驗證 | 輸入來源庫及當事人、條款、證據版本與一項或多項履約標的。 |
| 狀態與完成條件 | 原子保存第一版生效基準。 |
| 結果與受眾 | 結果只提供有來源讀取權的操作者。 |
| LINE 呈現 | 不適用，使用 Repository 頁面。 |
| 訊息與動作 | 不適用，無訊息發送。 |
| Webhook 接收 | 不適用，無 Webhook。 |
| 意圖與並行 | 同庫同操作者請求 ID 同內容回原結果，內容改變回衝突。 |
| 投遞重試 | 不適用，無通知投遞。 |
| 失敗處理 | 未授權或定位失敗時返回可辨識的拒絕。失敗後可重試。 |
| 路由與 Adapter | Contracts 巢狀路由組裝領域 UI，以 Server Function 傳入驗證後的資料。 |
| LINE 入口 | MINI App／Web 的 Repository 介面，聊天與 Rich Menu 不適用。 |
| 實作與測試 | 見 [領域上下文](../../src/contexts/contract/CONTEXT.md)。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 已授權且能力可用 | 從來源庫入口呼叫此用例 | 保存並回讀基準與證據。 | 自動測試 |
| 連結轉傳、權限不足或已撤回 | 從來源庫入口呼叫此用例 | 依目前來源授權拒絕。 | 自動測試 |
| 裝置能力不足、取消或來源未知 | 從來源庫入口呼叫此用例 | 未知識別或無效證據回可辨識結果。 | 自動測試 |
| 重複觸發、通知失敗或重新開啟 | 從來源庫入口呼叫此用例 | 重送及重讀不產生額外基準。 | 自動測試 |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | contract.write-contract · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · Repository Contract 與 Contract Item · 來源 Repository 的有效 Owner，且來源未封存 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/contract/adapters/out/firestore-contract.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | intent-key (requestId) · 同一操作者及來源庫的請求 ID 重送回傳原合約版本，改變輸入時拒絕 |

[機器契約](./contract.write-contract.json)
<!-- decision:end -->
