# Feature Contract：將 Project 草稿轉為來源 Issue

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/project/application/commands/convert-draft-issue.ts)
- 自動測試：[測試](../../src/contexts/project/tests/application/convert-draft-issue.test.ts)
- LINE Console／真機：待驗或不適用

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | Project 在原 Item 上將草稿轉成 Repository Issue。 |
| 操作者與身分 | 有效平台 Session。 |
| 資源與授權 | Project 寫入及目的庫建立 Issue 資格；提交時核對來源、封存與所有權版本。 |
| 操作入口 | Project → 項目詳情 → 目的 Repository 網址。 |
| 能力與政策 | 網站或 MINI App 的 Session。 |
| 輸入與驗證 | itemId、projectId 與 repositoryId；subject 須符合 Session。 |
| 狀態與完成條件 | 同一資料庫交易記錄轉換、建立正式 Issue、收錄至相同 Item。 |
| 結果與受眾 | 轉正後依來源授權取得標題、編號與目前狀態。 |
| LINE 呈現 | 網頁表單。 |
| 訊息與動作 | 無 LINE 投遞。 |
| Webhook 接收 | 無 Webhook。 |
| 意圖與並行 | 每份草稿最多轉正一次。並行提交不同目的庫只能成功一次。 |
| 投遞重試 | 同一目的地可重送；先前已解除收錄時不能重建。 |
| 失敗處理 | 目的地不可寫、權限過期或已選其他目的均拒絕。 |
| 路由與 Adapter | [Server Function](../../src/contexts/project/adapters/in/convert-draft-issue.functions.ts)。 |
| LINE 入口 | 網站與 MINI App。 |
| 實作與測試 | [領域 UI](../../src/contexts/project/ui/convert-draft-issue.tsx) · [交易](../../src/contexts/project/adapters/out/firestore-project.server.ts)。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 草稿轉正 | 選擇目的庫並重載 | Item 網址維持不變，來源可在目的庫開啟 | [瀏覽器](../../tests/browser/projects.spec.ts) |
| 封存、並行選擇目的庫或解除後重送 | 嘗試轉正 | 交易回滾，沒有孤立來源、重複收錄或被重建的關係 | [Firestore Emulator](../../src/contexts/project/tests/application/convert-draft-issue.test.ts) |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | project.convert-draft-issue · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · Project Item 與目的 Repository Issue · 當下具 Project 管理權及目的庫建立 Issue 權限 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/project/adapters/out/firestore-project.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | natural-key (projectId, itemId) · 每份草稿只可轉正一次。重送相同目的地回原收錄，其他目的地或已解除的收錄拒絕。 |

[機器契約](./project.convert-draft-issue.json)
<!-- decision:end -->
