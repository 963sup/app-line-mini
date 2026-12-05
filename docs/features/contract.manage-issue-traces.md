# Feature Contract：連結及解除履約標的與 Issue

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/contract/application/commands/manage-issue-traces.ts)
- 自動測試：[測試](../../src/contexts/contract/tests/application/manage-issue-traces.test.ts)
- LINE Console／真機：待驗或不適用

## 操作規則

- **MUST** 由 Contract 管理同庫履約追溯，保留來源 Issue 狀態及當時生效條款。

## 操作決策

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | Contract 維護 contract.manage-issue-traces，見頁首用例。 |
| 操作者與身分 | 已登入的操作者在 Repository 的合約詳情送出操作，Session 提供可信身分。 |
| 資源與授權 | 當期生效標的與 Issue 同庫，須有來源庫管理權且未封存。 |
| 操作入口 | 網站及 MINI App 的 Repository → Contracts → 履約標的。 |
| 能力與政策 | 沿用平台 Session。此操作使用應用程式內的 Server Function。 |
| 輸入與驗證 | subject 用於比對當前 Session，repositoryId、contractId、itemId 及庫內 issueNumber 定位配對，action 選 link 或 unlink。 |
| 狀態與完成條件 | 提交後重新讀取合約詳情。追溯持有穩定的 Issue ID。 |
| 結果與受眾 | 目前有權讀取兩端的操作者可看到來源工作的編號及標題。 |
| LINE 呈現 | 網站表單，無 LINE 呈現模板。 |
| 訊息與動作 | 同源 RPC 回應，無訊息或動作 token。 |
| Webhook 接收 | 無 Webhook 入口。 |
| 意圖與並行 | 配對唯一鍵保證同時或重複建立只有一筆。解除已不存在的配對回傳 conflict。 |
| 投遞重試 | 回應遺失時重新查詢配對。 |
| 失敗處理 | 身分不符或權限不足拒絕，Owner 版本過期、庫已封存或來源不同庫不能寫入。 |
| 路由與 Adapter | [Server Function](../../src/contexts/contract/adapters/in/manage-issue-traces.functions.ts) 使用 Session 與操作輸入解析。 |
| LINE 入口 | 從網站或 MINI App 進入，沒有聊天入口。 |
| 實作與測試 | [Contract UI](../../src/contexts/contract/ui/contract-item-traces.tsx) → [組裝](../../src/contexts/contract/composition/manage-issue-traces.server.ts) → 用例及持久化。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 管理者 | 連結後重載並開啟 Issue | 以來源庫及 Issue 編號定位 | [瀏覽器](../../tests/browser/repositories.spec.ts) |
| 異庫編號、失效標的或 Repository 已封存 | 寫入 | 拒絕且資料維持原值 | Firestore Emulator 案例 |
| 同一 Issue 支援兩個標的 | 解除連結並重讀 | 保留另一追溯、來源 Issue 與原生效基準 | Firestore Emulator 案例 |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | contract.manage-issue-traces · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · Contract Item 與同庫 Issue 的履約追溯 · 來源 Repository 的有效 Owner，且來源未封存 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/contract/adapters/out/firestore-contract.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | natural-key (contractId, itemId, issueNumber) · 依同庫 Issue 編號解析穩定 ID，同一配對最多一條追溯。 |

[機器契約](./contract.manage-issue-traces.json)
<!-- decision:end -->
