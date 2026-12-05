# Feature Contract：變更 Wiki 頁面的庫內路徑

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/repository/application/commands/rename-wiki.ts)
- 自動測試：[測試](../../src/contexts/repository/tests/application/rename-wiki.test.ts)
- LINE Console／真機：待驗或不適用

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | Repository 管理 Wiki Page 的路徑名稱。 |
| 操作者與身分 | Session 辨識操作者。 |
| 資源與授權 | 有效 Owner 且來源庫可寫；提交時比對所有權版本。 |
| 操作入口 | Wiki → 頁面詳情 → 變更 Wiki 路徑。 |
| 能力與政策 | 網站或 MINI App。 |
| 輸入與驗證 | 既有正規路徑、新路徑及已讀路徑版本。 |
| 狀態與完成條件 | 原子新增一筆路徑歷史；內容修訂有獨立版本。 |
| 結果與受眾 | 只有具來源讀權者可由新路徑或舊別名讀取。 |
| LINE 呈現 | 網頁表單。 |
| 訊息與動作 | 無訊息發送。 |
| Webhook 接收 | 無 Webhook。 |
| 意圖與並行 | 每個路徑在同庫永久指向同一 Page。可改回自己曾經使用的路徑。 |
| 投遞重試 | 回應遺失時可重送同一操作。 |
| 失敗處理 | 撞名、舊路徑版本及封存庫拒絕修改。 |
| 路由與 Adapter | [Server Function](../../src/contexts/repository/adapters/in/rename-wiki.functions.ts)。 |
| LINE 入口 | 網站及 MINI App 的 Wiki 頁面。 |
| 實作與測試 | [Wiki UI](../../src/contexts/repository/ui/repository-wiki.tsx) · [持久化](../../src/contexts/repository/adapters/out/firestore-wiki.server.ts)。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 更名後重新開啟舊版網址 | 由原網址回讀版本並開啟最新版本 | 原內容仍可定位、現行路徑可辨識 | [瀏覽器](../../tests/browser/repositories.spec.ts) |
| 兩頁同時請求同一路徑或讀者無權存取 | 提交或讀取舊網址 | 最多一頁成功；受限內容不可見 | [Firestore Emulator](../../src/contexts/repository/tests/application/rename-wiki.test.ts) |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | repository.rename-wiki · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · Wiki Page 的穩定識別與路徑歷史 · 來源 Repository 的有效 Owner，且來源未封存 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/repository/adapters/out/firestore-wiki.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | natural-key (repositoryId, slug, expectedPathVersion) · 路徑變更以舊路徑、目前路徑版本與新路徑辨識，歷史路徑只屬於原頁。 |

[機器契約](./repository.rename-wiki.json)
<!-- decision:end -->
