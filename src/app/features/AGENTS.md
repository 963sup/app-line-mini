# features

- **Responsibility**　提供可獨立組合的具名領域 UI 與應用能力。
- **Ownership**　UI 元件、依身分及資源分範圍的 Query Keys、草稿與訂閱生命週期。
- **Boundary**　私有 UI、查詢與草稿留在來源功能。跨域 Widget、Workflow 或 Page 透過 Feature 公開入口組合能力。
- **Dependencies**　同一 Feature、公開客戶端契約、RPC、公開瀏覽器整合、共用呈現工具及 shadcn。
- **Public API**　由實際消費的 `index.ts` 或具名子入口匯出，Workflow 可直接使用來源 Feature 的純查詢鍵契約 `query-keys.ts`。工具子功能由各自的 `index.ts` 匯出具名元件。新增入口須核對架構矩陣與消費者。
- **Placement**　按來源 Context／能力分組，業務用例由 Context 維護。需要跨域協調時由組合端提供具名回呼或插槽。
- **Naming**　採產品詞彙與具名 Query Keys。
- **Runtime**　客戶端可達。
- **Verification**　依[瀏覽器驗收](../../../docs/development/playwright.md)檢查登入切換、撤權、快取失效、錯誤及操作結果。

- **MUST** 將領域互動、讀寫結果及快取範圍保存在來源能力，經實際消費的公開入口暴露契約。跨域政策及持久化狀態由來源用例判定。

## 資料與互動生命週期

- **MUST** 依根層原生分工與 [App 狀態規則](../README.md#狀態與快取管理) 選唯一權威資料路徑。Query Key 包含影響結果的可信身分、資源、篩選與分頁條件；同一結果由來源 Feature 共用具名 options／key，不以多份可變 state 複製伺服器或衍生資料。
- **MUST** 訂閱、Collection、計時器及請求綁定實際身分、範圍與掛載生命週期；變更範圍或卸載時取消／釋放適用資源，並阻止舊世代晚回、撤權後資料與失效訂閱重新寫入現行畫面。取消訊號可用時傳遞至底層讀取。
- **MUST** 異動的成功以來源操作結果及權威資料為準。採用 Optimistic Update 時，定義失敗回復與並行異動的校正方式，不用舊快照覆蓋較新的成功結果；僅失效實際受影響範圍。
- **SHOULD** 優先以原生 Query／DB／Form 與 React 組合能力處理狀態，獨立查詢按需並行，衍生資料直接計算；有量測或明確大型資料需求才增加 memoization、Virtual 或額外快取。
