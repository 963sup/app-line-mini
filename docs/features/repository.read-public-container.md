# Feature Contract：匿名讀取公開Repository

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/repository/application/queries/read-public-container.ts)
- 自動測試：[測試](../../src/contexts/repository/tests/application/read-public-container.test.ts)
- LINE Console／真機：不適用，此操作在容器頁面執行。

## 操作規則

- **MUST** 只投影標題，私人或錯誤定位均回傳相同的 not-found。

## 操作決策

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | 匿名讀取公開Repository，由 Repository 維護。 |
| 操作者與身分 | 匿名訪客 |
| 資源與授權 | 只查詢擁有者明確公開的容器與可公開來源。 |
| 操作入口 | Repository 容器網址與公開讀取 HTTP。 |
| 能力與政策 | 容器導覽與伺服器操作。 |
| 輸入與驗證 | 所有者與庫 ID |
| 狀態與完成條件 | 只投影標題，私人或錯誤定位均回傳相同的 not-found。 |
| 結果與受眾 | 只向訪客提供容器標題。 |
| LINE 呈現 | 網頁操作使用容器頁面。 |
| 訊息與動作 | 頁面讀取操作結果，沒有訊息或 token。 |
| Webhook 接收 | 本操作由頁面請求觸發，無 Webhook 事件。 |
| 意圖與並行 | 讀取可重複，每次查詢目前的公開版本。 |
| 投遞重試 | 沒有對外發送請求。 |
| 失敗處理 | 容器未公開時隱藏，資料庫錯誤回報失敗。 |
| 路由與 Adapter | GET read-public-container → repository composition → 用例及資料庫 Adapter。 |
| LINE 入口 | 個人與組織容器共用網頁入口。 |
| 實作與測試 | 上方用例及測試連結對應下方機器契約。 |

## 可觀察的驗收條件

預設私人、明確公開、錯誤所有者、撤銷及過期寫入由Firestore Emulator測試驗收。

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | repository.read-public-container · query |
| 正式入口 | 啟用 |
| 身分與授權 | anonymous · Repository 的可見性與讀取範圍 · 只查詢擁有者明確公開的容器與可公開來源。 |
| API 與頁面 | GET Server Function、GET HTTP |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/repository/adapters/out/firestore-repository.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | public · 隱藏不可公開的資源。 |

[機器契約](./repository.read-public-container.json)
<!-- decision:end -->
