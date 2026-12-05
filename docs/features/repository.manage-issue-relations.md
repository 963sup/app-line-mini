# Feature Contract：連結與解除子議題及阻擋依賴

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/repository/application/commands/manage-issue-relations.ts)
- 自動測試：[測試](../../src/contexts/repository/tests/application/manage-issue-relations.test.ts)
- LINE Console／真機：待驗或不適用

## 操作規則

- **MUST** 工作拆解與阻擋是兩張有方向的無環圖。父項最多 100 個子項，巢狀上限 8 層，子項只有一個父項。

## 操作決策

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | Repository 維護 repository.manage-issue-relations，見頁首用例。 |
| 操作者與身分 | 已登入的操作者在 Repository 的 Issue 詳情送出操作，Session 提供可信身分。 |
| 資源與授權 | 命令端須有管理權且未封存；拆解另需目的庫管理權且未封存；阻擋另需對端可讀。 |
| 操作入口 | 網站及 MINI App 的 Repository → Issues → Issue 詳情。 |
| 能力與政策 | 沿用平台 Session。此操作使用應用程式內的 Server Function。 |
| 輸入與驗證 | subject 用於比對當前 Session，repositoryId、sourceId、targetRepositoryId 及 targetNumber 定位兩端，kind 選 sub-issue 或 blocks，action 選 link、unlink 或 reparent。重掛另指定 newParent 的庫及編號，查驗原父項、子項與新父項三個作用域。 |
| 狀態與完成條件 | 提交後重新讀取 Issue 詳情。以穩定 Issue ID 維護關係，展開查詢時再次驗證兩端授權。 |
| 結果與受眾 | 目前有權讀取兩端的操作者可看到對端標題、庫內編號、連結及方向。 |
| LINE 呈現 | 網站表單，無 LINE 呈現模板。 |
| 訊息與動作 | 同源 RPC 回應，無訊息或動作 token。 |
| Webhook 接收 | 無 Webhook 入口。 |
| 意圖與並行 | 配對唯一鍵保證同時或重複建立只有一筆。解除已不存在的配對回傳 conflict。 |
| 投遞重試 | 回應遺失時重新查詢配對。 |
| 失敗處理 | 身分不符或權限不足拒絕，Owner 版本過期、庫已封存或關係會違反圖規則不能寫入。 |
| 路由與 Adapter | [Server Function](../../src/contexts/repository/adapters/in/manage-issue-relations.functions.ts) 使用 Session 與操作輸入解析。 |
| LINE 入口 | 從網站或 MINI App 進入，沒有聊天入口。 |
| 實作與測試 | [Issue UI](../../src/contexts/repository/ui/issue-relations.tsx) → [組裝](../../src/contexts/repository/composition/manage-issue-relations.server.ts) → 用例及持久化。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 管理者 | 連結後重載並開啟對端 Issue | 使用對端庫與 Issue 編號定位 | [瀏覽器](../../tests/browser/repositories.spec.ts) |
| 形成循環、重複父項、超過上限或 Repository 已封存 | 寫入 | 拒絕且資料維持原值 | Firestore Emulator 案例 |
| 兩個重掛競爭相同原父項 | 提交兩次 | 僅一筆成功，原邊的取代與圖限制檢查在同一提交內 | 頁首Firestore Emulator測試 |
| 已連結兩端 | 解除連結並重讀 | 保留兩端 Issue | Firestore Emulator 案例 |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | repository.manage-issue-relations · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · 來源與對端 Issue 的工作拆解或阻擋 · 來源有效 Owner，子項另需目的庫有效 Owner，阻擋另需目的庫讀取權 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/repository/adapters/out/firestore-relations.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | natural-key (kind, sourceId, targetId) · 兩個方向圖各自無環，同類型同向配對重送保持唯一。 |

[機器契約](./repository.manage-issue-relations.json)
<!-- decision:end -->
