# Feature Contract：移轉 Repository 所有權

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/repository/application/commands/transfer-repository.ts)
- 自動測試：[測試](../../src/contexts/repository/tests/application/transfer-repository.test.ts)
- LINE Console／真機：不適用，此操作在容器頁面執行。

## 操作規則

- **MUST** 移轉後來源 ID 與 Issue 收錄保持，移除失效的導覽、舊授權與公開投影。

## 操作決策

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | 移轉 Repository 所有權，由 Repository 維護。 |
| 操作者與身分 | 以 Session 識別操作者，伺服器檢查有效 Owner |
| 資源與授權 | 操作者同時具有來源與目的工作區管理權，Repository 未封存。 |
| 操作入口 | Repository 設定頁提交 Server Function。 |
| 能力與政策 | 容器導覽與伺服器操作。 |
| 輸入與驗證 | 來源與目的所有者、穩定 Repository ID 及 requestId |
| 狀態與完成條件 | 移轉後來源 ID 與 Issue 收錄保持，移除失效的導覽、舊授權與公開投影。 |
| 結果與受眾 | 結果只回到提交操作的工作區。 |
| LINE 呈現 | 網頁操作使用容器頁面。 |
| 訊息與動作 | 頁面讀取操作結果，沒有訊息或 token。 |
| Webhook 接收 | 本操作由頁面請求觸發，無 Webhook 事件。 |
| 意圖與並行 | 同一操作者與 Repository 的請求識別綁定相同來源與目的。 |
| 投遞重試 | 沒有對外發送請求。 |
| 失敗處理 | 拒絕過期、失權或不合法的異動，重新取得最新容器。 |
| 路由與 Adapter | POST transfer-repository → repository composition → 用例及資料庫 Adapter。 |
| LINE 入口 | 個人與組織容器共用網頁入口。 |
| 實作與測試 | 上方用例及測試連結對應下方機器契約。 |

## 可觀察的驗收條件

在 Firestore Emulator 重送同一移轉意圖，驗證 Repository 只移轉一次。目的工作區已存在同名 Repository 時，應回報衝突並保留原所有權。

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | repository.transfer-repository · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · Repository、來源及目的所有者 · 操作者同時具有來源與目的工作區管理權，Repository 未封存。 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/repository/adapters/out/firestore-repository.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | intent-key (requestId) · 同一操作者與 Repository 的請求識別綁定相同來源與目的。 |

[機器契約](./repository.transfer-repository.json)
<!-- decision:end -->
