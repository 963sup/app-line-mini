# Feature Contract：管理 Project 已儲存視圖

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/project/application/commands/manage-views.ts)
- 自動測試：[測試](../../src/contexts/project/tests/application/manage-views.test.ts)
- LINE Console／真機：待驗或不適用

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | Project 負責視圖的持久設定。 |
| 操作者與身分 | 有效登入管理者從 Project 首頁或所選視圖發起。 |
| 資源與授權 | View 限定本 Project，設定寫入重驗有效 Owner 版本。 |
| 操作入口 | Project → 新增視圖，或動態視圖頁籤 → 視圖設定。 |
| 能力與政策 | 網站或 MINI App 的 Session。 |
| 輸入與驗證 | viewId、名稱、標題篩選、排序。更新及刪除提交已讀版本。 |
| 狀態與完成條件 | 建立、更新或刪除視圖；刪除後可回到項目清單。 |
| 結果與受眾 | 表格僅投影已獲授權的 Project Items。 |
| LINE 呈現 | 網頁表格與操作表單。 |
| 訊息與動作 | 無訊息派送。 |
| Webhook 接收 | 無 Webhook。 |
| 意圖與並行 | 同一 View ID 重送建立只會有一筆。舊版本無法覆寫新版本。 |
| 投遞重試 | 重讀定義，確認是否已提交。 |
| 失敗處理 | 拒絕越權、版本衝突及刪除後的建立重送。 |
| 路由與 Adapter | [Server Function](../../src/contexts/project/adapters/in/manage-views.functions.ts)。 |
| LINE 入口 | 網站與 MINI App 的 Project 頁面。 |
| 實作與測試 | [領域 UI](../../src/contexts/project/ui/project-views.tsx) · [持久化](../../src/contexts/project/adapters/out/firestore-project.server.ts)。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 保存標題篩選、重載及修改 | 打開同一 View URL | 基於授權清單顯示相符合的項目 | [瀏覽器](../../tests/browser/projects.spec.ts) |
| 同時修改、撤權、刪除後重送 | 比對版本與所有權 | 無重複視圖，保留 Item 與來源 | [Firestore Emulator](../../src/contexts/project/tests/application/manage-views.test.ts) |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | project.manage-views · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · Project 所屬的 View 定義 · Project 當前有效管理者，查詢採專案及來源授權。 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/project/adapters/out/firestore-project.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | natural-key (projectId, viewId) · 建立使用穩定 ID；修改與刪除比對已讀版本，刪除後保留已使用的 ID。 |

[機器契約](./project.manage-views.json)
<!-- decision:end -->
