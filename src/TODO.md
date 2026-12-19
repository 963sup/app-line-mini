# src · 架構待辦

依據 [b8b0e60](https://github.com/963sup/app-line-mini/commit/b8b0e60c60f791f335bdd7f1f165d7d983c8b05e) 的目標文件、分層規則與抽查程式碼。範圍為 src 與第一層。以下為靜態審查，驗收方式尚未執行。

## 優先修正跨層規則

- [ ] **收窄 App → RPC 的允許範圍。** [根層矩陣](ARCHITECTURE.md) 以整個 App 為匯入端，漏掉[現行矩陣](../docs/development/architecture.md#跨邊界依賴矩陣)對 Feature 與父路由 Loader 的區分。依 [App 案例](app/TODO.md) 補列例外，確認任意頁面不能直接發起寫入。
- [ ] **消除持久化路徑與責任重疊。** 同步 [Infrastructure](infrastructure/TODO.md) 的資料所有權與 [Adapters](adapters/TODO.md) 的欄位映射規則。以一個來源 Port 追到唯一儲存實作，確認出站映射不取得資料庫控制代碼。
- [ ] **補齊傳輸入口的掃描邊界。** 根層對路由樹的描述應指向 [Routes 排除規則](routes/TODO.md)。驗收時比對實際路由清單，避免把內部處理器當作公開端點。

## 第一層追蹤

| 負責目錄 | 判定 | 待辦 |
| --- | --- | --- |
| [app/](app/TODO.md) | 文件缺口 | 收窄頁面與版型的 RPC 權限 |
| [routes/](routes/TODO.md) | 文件缺口 | 區分可掃描路由與內部 Handler |
| [contexts/](contexts/TODO.md) | 文件缺口 | 補足應用服務與公開契約的歸屬 |
| [infrastructure/](infrastructure/TODO.md) | 配置衝突 | 統一持久化目錄的分組順序 |
| [adapters/](adapters/TODO.md) | 文件缺口 | 釐清出站映射與實際儲存的分界 |
| [bootstrap/](bootstrap/TODO.md) | 待驗證 | 核對工作流程識別碼的實作歸屬 |
| [core/](core/TODO.md) | 待驗證 | 確認標題搜尋的 50 筆上限由誰決定 |
| [environments/](environments/TODO.md) | 文件缺口 | 補足公開且跨執行環境的設定分類 |
| [shadcn/](shadcn/TODO.md) | 文件缺口 | 修正工具依賴圖的方向歧義 |

文件缺口可先修正文案。待驗證項目在確認消費端契約與相容性前，不據此搬移或改寫程式碼。

## OpenAI

- [x] 分離三項辨識任務與 OpenAI 技術入口，限制跨層匯入。

## 地點選擇

- [x] 完成 [App 選址互動](app/TODO.md#repository-地點選擇) 與 [Google Maps 瀏覽器契約](infrastructure/TODO.md#google-maps)，保留原主地點。

## Repository 多地點

- [x] 完成多地點管理、附近搜尋與多圍欄判定，保留既有主地址。

## 組織地圖

- [x] 完成同組織地點查詢、群聚和距離篩選，以及 Google Maps 和互動地球切換。
