# Feature Contract：在 Project 建立草稿項目

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/project/application/commands/create-draft-issue.ts)
- 自動測試：[測試](../../src/contexts/project/tests/application/create-draft-issue.test.ts)
- LINE Console／真機：待驗或不適用

## 操作規則

- **MUST** 草稿保存在指定 Project，依穩定 Item ID 定位。支援同一 Project 內多個獨立草稿。

## 操作決策

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | Project 維護 project.create-draft-issue，見頁首用例。 |
| 操作者與身分 | 已登入的操作者在 Project 的項目頁面送出操作，Session 提供可信身分。 |
| 資源與授權 | 個人 Owner 或當前組織有效 Owner 可建立草稿。 |
| 操作入口 | 網站及 MINI App 的 Project → 所有項目。 |
| 能力與政策 | 沿用平台 Session。此操作使用應用程式內的 Server Function。 |
| 輸入與驗證 | subject 用於比對當前 Session，projectId 定位專案，提供 title 及 requestId。 |
| 狀態與完成條件 | 提交草稿後失效 Project 清單並導覽至項目詳情。 |
| 結果與受眾 | 有 Project 讀取權的成員可讀草稿。 |
| LINE 呈現 | 網站表單，無 LINE 呈現模板。 |
| 訊息與動作 | 同源 RPC 回應，無訊息或動作 token。 |
| Webhook 接收 | 無 Webhook 入口。 |
| 意圖與並行 | 同操作者、專案與請求識別對應相同 Item ID，同標題重送回原項目，不同標題回衝突。 |
| 投遞重試 | 回應遺失時可重送同一意圖。 |
| 失敗處理 | 身分不符或權限不足拒絕，組織版本過期拒絕寫入。 |
| 路由與 Adapter | [Server Function](../../src/contexts/project/adapters/in/create-draft-issue.functions.ts) 使用 Session 與操作輸入解析。 |
| LINE 入口 | 從網站或 MINI App 進入，沒有聊天入口。 |
| 實作與測試 | [Project UI](../../src/contexts/project/ui/create-draft-issue.tsx) → [組裝](../../src/contexts/project/composition/create-draft-issue.server.ts) → 用例及持久化。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 管理者 | 建立草稿後重載詳情 | 依 Item ID 顯示同一草稿 | [瀏覽器](../../tests/browser/projects.spec.ts) |
| 不同 Owner 或組織版本過期 | 寫入 | 拒絕且資料維持原值 | Firestore Emulator 案例 |
| 重複提交 | 同一意圖重送並重讀 | 只有一筆草稿 | Firestore Emulator 案例 |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | project.create-draft-issue · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · Project Draft Issue · 專案的個人 Owner 或組織有效 Owner |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/project/adapters/out/firestore-project.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | intent-key (projectId, requestId) · 同操作者、專案及請求識別重送同標題只建立一個草稿，改用其他標題拒絕。 |

[機器契約](./project.create-draft-issue.json)
<!-- decision:end -->
