# Feature Contract：管理 Repository 的 Project 導覽連結

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/project/application/commands/manage-repository-links.ts)
- 自動測試：[測試](../../src/contexts/project/tests/application/manage-repository-links.test.ts)
- LINE Console／真機：待驗或不適用

## 操作規則

- **MUST** 只在同一 Owner 的 Project 與 Repository 建立多對多的導覽連結。收錄另依[收錄契約](project.manage-issue-items.md)。

## 操作決策

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | Project 維護 project.manage-repository-links，見頁首用例。 |
| 操作者與身分 | 已登入的操作者在 Repository 的 Projects 頁籤送出操作，Session 提供可信身分。 |
| 資源與授權 | 兩容器同 Owner，有效管理者可寫入。來源庫允許讀取且仍可修改。 |
| 操作入口 | 網站及 MINI App 的 Repository → Projects。 |
| 能力與政策 | 沿用平台 Session。此操作使用應用程式內的 Server Function。 |
| 輸入與驗證 | subject 用於比對當前 Session，projectId、repositoryId 定位配對，action 選 link 或 unlink。 |
| 狀態與完成條件 | 提交導覽配對後失效該工作區 Project 查詢，再讀取持久化關係。 |
| 結果與受眾 | 目前有權讀取兩端的操作者可看到專案連結。 |
| LINE 呈現 | 網站表單，無 LINE 呈現模板。 |
| 訊息與動作 | 同源 RPC 回應，無訊息或動作 token。 |
| Webhook 接收 | 無 Webhook 入口。 |
| 意圖與並行 | 配對唯一鍵保證同時或重複建立只有一筆。解除已不存在的配對回傳 conflict。 |
| 投遞重試 | 回應遺失時重新查詢配對。 |
| 失敗處理 | 身分不符或權限不足拒絕，版本過期、封存或所有者不同不能寫入。 |
| 路由與 Adapter | [Server Function](../../src/contexts/project/adapters/in/manage-repository-links.functions.ts) 使用 Session 與操作輸入解析。 |
| LINE 入口 | 從網站或 MINI App 進入，沒有聊天入口。 |
| 實作與測試 | [Project UI](../../src/contexts/project/ui/repository-project-links.tsx) → [組裝](../../src/contexts/project/composition/manage-repository-links.server.ts) → 用例及持久化。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 管理者 | 連結後重載並開啟 Project | 導覽以 Owner 及專案編號定位 | [瀏覽器](../../tests/browser/repositories.spec.ts) |
| 不同 Owner、版本過期或 Repository 已封存 | 寫入 | 拒絕且資料維持原值 | Firestore Emulator 案例 |
| 已有收錄 | 解除連結並重讀 | 保留來源 Issue 與收錄 | Firestore Emulator 案例 |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | project.manage-repository-links · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · Repository 與同 Owner Project 的導覽連結 · 目前可管理同 Owner 的兩個容器且 Repository 未封存 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/project/adapters/out/firestore-project.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | natural-key (projectId, repositoryId) · 同一配對最多一筆；重複解除已不存在的連結回報衝突。 |

[機器契約](./project.manage-repository-links.json)
<!-- decision:end -->
