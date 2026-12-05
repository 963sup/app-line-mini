# Feature Contract：發起討論、回應與管理採納答案

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/repository/application/commands/manage-discussions.ts)
- 自動測試：[測試](../../src/contexts/repository/tests/application/manage-discussions.test.ts)
- LINE Console／真機：不適用。網站與 MINI App 使用同一 Session。

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | repository.manage-discussions 管理或讀取 Repository 內的討論。 |
| 操作者與身分 | 來源成員透過 Session 發起；分類、採納及關閉由有效 Owner 管理。 |
| 資源與授權 | 分類、討論及留言各自屬於同一個來源庫。答案須屬於同討論及問答分類。 |
| 操作入口 | Repository → Discussions → 庫內討論編號。 |
| 能力與政策 | 網站與 MINI App 直接使用平台授權。 |
| 輸入與驗證 | 討論編號獨立於 Issue。提交分類、留言和討論以穩定 ID 去重，開關與採納驗證預期版本。 |
| 狀態與完成條件 | 建立分類後可獨立發起討論，再透過詳情留言。關閉阻擋新留言，已採納答案維持可讀。 |
| 結果與受眾 | 只有可讀來源 Repository 的使用者可以看到內容及留言。 |
| LINE 呈現 | 網頁表單，無 LINE 訊息模板。 |
| 訊息與動作 | 無訊息發送。 |
| Webhook 接收 | 沒有 Webhook 入口。 |
| 意圖與並行 | 相同 ID 及內容可重讀，同一歷史版本只能接受一次競爭變更。 |
| 投遞重試 | 重新開啟已授權的討論清單或詳情。 |
| 失敗處理 | 拒絕跨庫分類、跨討論答案、錯誤版本、封存及撤權後寫入。 |
| 路由與 Adapter | [Server Function](../../src/contexts/repository/adapters/in/manage-discussions.functions.ts)。 |
| LINE 入口 | 網站或 MINI App 透過 Repository 頁籤進入。 |
| 實作與測試 | [討論 UI](../../src/contexts/repository/ui/repository-discussions.tsx)。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 有權工作區成員及管理者 | 發起討論、留言、採納、指派標籤及關閉，重載 | 同一討論仍可定位，關閉與採納各自保留 | [瀏覽器](../../tests/browser/repositories.spec.ts) |
| 跨作用域、重送或並行變更 | 提交不合法答案或相同修訂 | 拒絕且無額外寫入 | [Firestore Emulator](../../src/contexts/repository/tests/application/manage-discussions.test.ts) |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | repository.manage-discussions · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · Repository 擁有的 Discussion、Category 及 Comment · 已登入且來源可讀可發起與留言；來源有效 Owner 可管理分類、開關或答案；封存阻擋提交 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/repository/adapters/out/firestore-discussions.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | natural-key (repositoryId, id) · 建立分類、討論或留言時穩定 ID 去重。開關與採納以預期版本控制。 |

[機器契約](./repository.manage-discussions.json)
<!-- decision:end -->
