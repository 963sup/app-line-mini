# Feature Contract：設定對匿名訪客的可見性：Repository

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/repository/application/commands/set-visibility.ts)
- 自動測試：[測試](../../src/contexts/repository/tests/application/set-visibility.test.ts)
- LINE Console／真機：不適用，此操作在容器頁面執行。

## 操作規則

- **MUST** 以版本交換公開狀態。首次設定前為私人，撤銷後舊版本不能重新公開。

## 操作決策

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | 設定對匿名訪客的可見性：Repository，由 Repository 維護。 |
| 操作者與身分 | 以 Session 識別操作者，伺服器檢查有效 Owner |
| 資源與授權 | 容器個人 Owner 或組織有效 Owner。 |
| 操作入口 | Repository 設定頁提交 Server Function。 |
| 能力與政策 | 容器導覽與伺服器操作。 |
| 輸入與驗證 | 容器 ID、Owner、目標可見性及已讀版本 |
| 狀態與完成條件 | 以版本交換公開狀態。首次設定前為私人，撤銷後舊版本不能重新公開。 |
| 結果與受眾 | 結果只回到提交操作的工作區。 |
| LINE 呈現 | 網頁操作使用容器頁面。 |
| 訊息與動作 | 頁面讀取操作結果，沒有訊息或 token。 |
| Webhook 接收 | 本操作由頁面請求觸發，無 Webhook 事件。 |
| 意圖與並行 | 依已讀版本提交可見性。公開後再設私有，重送舊公開命令不能再次公開。 |
| 投遞重試 | 沒有對外發送請求。 |
| 失敗處理 | 拒絕過期、失權或不合法的異動，重新取得最新容器。 |
| 路由與 Adapter | POST set-visibility → repository composition → 用例及資料庫 Adapter。 |
| LINE 入口 | 個人與組織容器共用網頁入口。 |
| 實作與測試 | 上方用例及測試連結對應下方機器契約。 |

## 可觀察的驗收條件

預設私人、明確公開、錯誤所有者、撤銷及過期寫入由Firestore Emulator測試驗收。

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | repository.set-visibility · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · Repository 的可見性與讀取範圍 · 容器個人 Owner 或組織有效 Owner。 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/repository/adapters/out/firestore-repository.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 重新確認 Session 及資源版本。 |
| 冪等策略 | natural-key (id, version) · 依已讀版本提交可見性。公開後再設私有，重送舊公開命令不能再次公開。 |

[機器契約](./repository.set-visibility.json)
<!-- decision:end -->
