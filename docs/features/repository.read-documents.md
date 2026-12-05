# Feature Contract：讀取 Repository 文件及歷史版本

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/repository/application/queries/read-documents.ts)
- 自動測試：[測試](../../src/contexts/repository/tests/application/read-documents.test.ts)
- LINE Console／真機：待驗或不適用

此入口讀取文件摘要或單一文件的不可變版本歷史。

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | `repository.read-documents`，由 Repository Context 維護，使用頁首連結的用例。 |
| 操作者與身分 | Documents 頁籤操作，伺服器由 Session 取得 Actor。 |
| 資源與授權 | 來源 Repository 的現行讀取權。 |
| 操作入口 | 登入後的 Documents 清單與詳情。 |
| 能力與政策 | 使用 Session 與來源庫授權，檔案存於 Cloud Storage；下載時重新檢查來源庫讀取權限。 |
| 輸入與驗證 | 依 repositoryId 讀取；提供 documentId 時只讀同庫版本。subject 僅用於比對快取身分。 |
| 狀態與完成條件 | Query 回傳摘要或版本，不寫資料。 |
| 結果與受眾 | 只有目前有來源權限的呼叫者。清單僅回傳摘要。 |
| LINE 呈現 | 無 LINE 專用呈現。 |
| 訊息與動作 | 只回傳 Server Function 結果。 |
| Webhook 接收 | 無 Webhook 入口。 |
| 意圖與並行 | 每次讀取依現行權限計算結果。 |
| 投遞重試 | 無外送。 |
| 失敗處理 | 找不到或不可讀時不回傳版本。 |
| 路由與 Adapter | [Server Function](../../src/contexts/repository/adapters/in/read-documents.functions.ts) 經輸入 adapter 驗證。 |
| LINE 入口 | 網站與 MINI App 可使用；無群組或 Rich Menu 專用入口。 |
| 實作與測試 | [正式 UI](../../src/contexts/repository/ui/repository-documents.tsx) 呼叫 Server Function；[Composition](../../src/contexts/repository/composition/read-documents.server.ts)接用例。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 已授權且能力可用 | 開啟文件或提交版本 | 可回讀當前與歷史版本 | 頁首測試及瀏覽器驗收 |
| 連結轉傳、權限不足或已撤回 | 重讀或寫入 | 拒絕且不揭露內容 | 頁首測試 |
| 裝置能力不足、取消或來源未知 | 使用內容欄或取消 | 無須特定裝置能力，取消不寫入 | 文件表單 |
| 重複觸發、通知失敗或重新開啟 | 重送或重讀 | 已核發版本及原文保持穩定 | 頁首測試 |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | repository.read-documents · query |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · Repository Document 與 Document Revision · 來源 Repository 可讀 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/repository/adapters/out/firestore-documents.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |

[機器契約](./repository.read-documents.json)
<!-- decision:end -->
