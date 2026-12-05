# Feature Contract：連結及解除 Issue 的證據版本

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/repository/application/commands/manage-issue-evidence.ts)
- 自動測試：[測試](../../src/contexts/repository/tests/application/manage-issue-evidence.test.ts)
- LINE Console／真機：待驗或不適用

## 操作規則

- **MUST** 引用證據時固定同庫 Document 與 Revision 的識別。
- **MAY** 獨立開立 Issue。

## 操作決策

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | Repository 維護 repository.manage-issue-evidence，見頁首用例。 |
| 操作者與身分 | 已登入的操作者在 Repository 的 Issue 詳情送出操作，Session 提供可信身分。 |
| 資源與授權 | Document Revision 與 Issue 同庫，須有來源庫管理權且未封存。 |
| 操作入口 | 網站及 MINI App 的 Repository → Issues → Issue 詳情。 |
| 能力與政策 | 沿用平台 Session。此操作使用應用程式內的 Server Function。 |
| 輸入與驗證 | subject 用於比對當前 Session，repositoryId、issueId、documentId 及 revisionId 定位配對，action 選 link 或 unlink。 |
| 狀態與完成條件 | 提交後重新讀取 Issue 詳情。證據引用固定版本 ID。 |
| 結果與受眾 | 目前有權讀取兩端的操作者可看到證據標題及版本號。 |
| LINE 呈現 | 網站表單，無 LINE 呈現模板。 |
| 訊息與動作 | 同源 RPC 回應，無訊息或動作 token。 |
| Webhook 接收 | 無 Webhook 入口。 |
| 意圖與並行 | 配對唯一鍵保證同時或重複建立只有一筆。解除已不存在的配對回傳 conflict。 |
| 投遞重試 | 回應遺失時重新查詢配對。 |
| 失敗處理 | 身分不符或權限不足拒絕，Owner 版本過期、庫已封存或來源不同庫不能寫入。 |
| 路由與 Adapter | [Server Function](../../src/contexts/repository/adapters/in/manage-issue-evidence.functions.ts) 使用 Session 與操作輸入解析。 |
| LINE 入口 | 從網站或 MINI App 進入，沒有聊天入口。 |
| 實作與測試 | [Issue UI](../../src/contexts/repository/ui/issue-evidence.tsx) → [組裝](../../src/contexts/repository/composition/manage-issue-evidence.server.ts) → 用例及持久化。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 管理者 | 引用後重載並開啟文件版本 | 以同庫文件識別與 Revision 定位 | [瀏覽器](../../tests/browser/repositories.spec.ts) |
| 異庫版本、錯誤文件或 Repository 已封存 | 寫入 | 拒絕且資料維持原值 | Firestore Emulator 案例 |
| 新增文件版本後 | 解除連結並重讀 | 保留 Issue 與文件兩個版本 | Firestore Emulator 案例 |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | repository.manage-issue-evidence · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · 同庫 Issue 與 Document Revision · 來源 Repository 的有效 Owner，且來源未封存 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/repository/adapters/out/firestore-documents.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | natural-key (issueId, revisionId) · 同一 Issue 與版本配對最多一筆；解除只變更引用。 |

[機器契約](./repository.manage-issue-evidence.json)
<!-- decision:end -->
