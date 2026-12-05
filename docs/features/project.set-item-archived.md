# Feature Contract：封存或還原 Project Item

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/project/application/commands/set-item-archived.ts)
- 自動測試：[測試](../../src/contexts/project/tests/application/set-item-archived.test.ts)
- LINE Console／真機：待驗或不適用

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | Project 管理自身 Item 的封存狀態。 |
| 操作者與身分 | 有效 Session 在 Item 詳情操作。 |
| 資源與授權 | Project 管理權、Item 歸屬及來源 Issue 讀權。 |
| 操作入口 | Project → 項目詳情；已封存可由清單切換。 |
| 能力與政策 | 網站／MINI App 的登入 Session。 |
| 輸入與驗證 | subject、projectId、itemId 及目標 archived 布林值。 |
| 狀態與完成條件 | 封存後移出預設清單與已儲存視圖；還原保留原識別。 |
| 結果與受眾 | 封存清單與一般清單共用來源授權。 |
| LINE 呈現 | 網頁表單。 |
| 訊息與動作 | 無 LINE 訊息。 |
| Webhook 接收 | 無 Webhook。 |
| 意圖與並行 | 重送相同目標狀態不重複；轉正時同交易保留 Item 狀態。 |
| 投遞重試 | 重新讀取兩組清單。 |
| 失敗處理 | 拒絕錯庫的收錄、已撤銷的權限與不存在的項目。 |
| 路由與 Adapter | [Server Function](../../src/contexts/project/adapters/in/set-item-archived.functions.ts)。 |
| LINE 入口 | 網站及 MINI App 的 Project。 |
| 實作與測試 | [操作元件](../../src/contexts/project/ui/item-archive-button.tsx) · [持久化](../../src/contexts/project/adapters/out/firestore-project.server.ts)。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 封存並還原 | 在兩種清單重新定位 | 原 Item ID、來源及內容保留 | [瀏覽器](../../tests/browser/projects.spec.ts) |
| 封存草稿後轉正並解除收錄 | 重送操作 | 保留封存狀態，解除後清理專案資料及保留來源 Issue | [Firestore Emulator](../../src/contexts/project/tests/application/set-item-archived.test.ts) |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | project.set-item-archived · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · Project Item 的封存狀態 · 有效 Project 管理者，來源 Issue 仍可讀 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/project/adapters/out/firestore-project.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | natural-key (projectId, itemId) · 以 Item ID 設定目標封存狀態，重送不會改變來源或重複封存。 |

[機器契約](./project.set-item-archived.json)
<!-- decision:end -->
