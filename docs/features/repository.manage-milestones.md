# Feature Contract：維護來源庫里程碑與 Issue 指派

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/repository/application/commands/manage-milestones.ts)
- 自動測試：[測試](../../src/contexts/repository/tests/application/manage-milestones.test.ts)
- LINE Console／真機：不適用，使用平台 Session。

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | repository.manage-milestones 由 Repository 維護庫內里程碑與同庫 Issue 指派。 |
| 操作者與身分 | 使用中的 Session 決定操作者。 |
| 資源與授權 | 讀取需來源可見，管理里程碑與指派需有效 Owner 及未封存的同一 Repository。 |
| 操作入口 | Issues → Milestones 管理標題、說明、期限及開關狀態；Issue 詳情選用里程碑。 |
| 能力與政策 | 網站或 MINI App 表單。 |
| 輸入與驗證 | subject 與 Session 對照；庫和里程碑以穩定 ID 定位。庫內編號獨立且不重用，期限是有效的日曆日期。 |
| 狀態與完成條件 | 建立、改期、關閉、重開、刪除、替換或解除指派後從來源重讀。 |
| 結果與受眾 | 可見里程碑和授權 Issue 的指派狀態僅傳給請求者。 |
| LINE 呈現 | 網站表單，無 LINE 模板。 |
| 訊息與動作 | 無訊息派送。 |
| Webhook 接收 | 無 Webhook。 |
| 意圖與並行 | 建立以 UUID 去重。編輯與刪除比對版本。已刪除的 ID 不可重建。 |
| 投遞重試 | 結果未知時重新讀取來源。 |
| 失敗處理 | 版本錯誤、舊歸屬不符、跨庫指派或封存時拒絕寫入。 |
| 路由與 Adapter | [Server Function](../../src/contexts/repository/adapters/in/manage-milestones.functions.ts)。 |
| LINE 入口 | 網站或 MINI App 從同一路由進入。 |
| 實作與測試 | [Repository 領域 UI](../../src/contexts/repository/ui/repository-milestones.tsx)。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 有權使用者 | 建立及指派，關閉里程碑後重新開啟 Issue 頁面 | 每個 Issue 至多歸屬一個同庫里程碑。關閉里程碑後 Issue 保留原狀態 | [瀏覽器](../../tests/browser/repository-issues.spec.ts) |
| 跨庫、撤權或過期版本 | 提交衝突操作及讀取 | 拒絕且不改動來源 | [Firestore Emulator驗收](../../src/contexts/repository/tests/application/manage-milestones.test.ts) |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | repository.manage-milestones · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · Repository Milestone 與 Issue 的選擇性歸屬 · 來源 Repository 的有效 Owner，且來源未封存 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/repository/adapters/out/firestore-classifications.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | natural-key (repositoryId, id) · 建立 ID 與庫內編號唯一；狀態變更比對版本。每個 Issue 同時最多歸屬一個里程碑。 |

[機器契約](./repository.manage-milestones.json)
<!-- decision:end -->
