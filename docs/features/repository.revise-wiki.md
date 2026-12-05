# Feature Contract：建立或修訂 Wiki 頁面

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/repository/application/commands/revise-wiki.ts)
- 自動測試：[測試](../../src/contexts/repository/tests/application/revise-wiki.test.ts)
- LINE Console／真機：不適用。網站及 MINI App 皆透過平台 Session。

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | Repository.revise-wiki 處理庫內 Wiki。 |
| 操作者與身分 | 從平台 Session 解析操作者。 |
| 資源與授權 | 來源 Repository 擁有 Wiki；讀取須有庫的讀權，寫入須為有效 Owner 且庫尚未封存。 |
| 操作入口 | Repository → Wiki 清單及頁面。 |
| 能力與政策 | 瀏覽器只需網站 Session。 |
| 輸入與驗證 | 庫、正規化路徑定位頁面；可指定版本。修訂時提供基底版本與內容。 |
| 狀態與完成條件 | 清單依路徑取得最新版本；同一基底只接受一筆修訂。 |
| 結果與受眾 | 結果僅回給有權操作者；歷史版本亦重新授權。 |
| LINE 呈現 | 網頁操作，無訊息模板。 |
| 訊息與動作 | 無訊息發送。 |
| Webhook 接收 | 無 Webhook。 |
| 意圖與並行 | 同一作者對同一基底重送相同內容可讀回成功。不同內容有版本衝突。 |
| 投遞重試 | 結果未知時按固定版本重讀。 |
| 失敗處理 | 拒絕封存後寫入；版本衝突時保留現有頁面。 |
| 路由與 Adapter | [Server Function](../../src/contexts/repository/adapters/in/revise-wiki.functions.ts)。 |
| LINE 入口 | 網站或 MINI App 均使用同一個授權入口。 |
| 實作與測試 | [Wiki UI](../../src/contexts/repository/ui/repository-wiki.tsx) 與上述用例、測試。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 來源可讀 | 開啟當前與指定版本，重新整理 | 讀回同一版本的內容 | [瀏覽器](../../tests/browser/repositories.spec.ts) |
| 撤權、封存、並行與重送 | 提交競爭修訂，撤權後重讀 | 只有一個版本成立，權限失效後無來源內容 | [Firestore Emulator驗收](../../src/contexts/repository/tests/application/revise-wiki.test.ts) |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | repository.revise-wiki · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · Repository Wiki Page 及其不可變版本 · 來源 Repository 的有效 Owner，且來源未封存 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/repository/adapters/out/firestore-wiki.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | natural-key (repositoryId, slug, expectedVersion) · 同一路徑及基底版本最多接受一筆修訂；相同操作者重送相同內容讀回成功。 |

[機器契約](./repository.revise-wiki.json)
<!-- decision:end -->
