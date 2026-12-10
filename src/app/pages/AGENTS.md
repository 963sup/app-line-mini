# pages

- **Responsibility**　組合完整頁面及使用者旅程。
- **Ownership**　具名頁面、標題、內容寬度與頁面專用組合。
- **Boundary**　路由宣告、loader、redirect 由 Routes 維護，領域查詢、異動與互動由 Feature 提供，跨領域流程由 Workflow 協調。
- **Dependencies**　使用公開 Layout、Feature、Widget、Workflow、shadcn、共用呈現工具及客戶端契約。
- **Public API**　具名頁面元件與路由使用的輔助函式。
- **Placement**　按業務頁面分組。參數樣式目錄、`_mini-app` 和路由用的 `index.tsx`、`page.tsx` 屬於路由結構。
- **Naming**　以資源或旅程命名的 `*-page.tsx`，例如 `file-details-page.tsx`。
- **Runtime**　繼承 App 的共享 React 約束。由 Routes 透過具名 Props 提供路由資料、連結插槽及操作回呼。
- **Verification**　依[Playwright 指南](../../../docs/development/playwright.md)驗證直連、重載、返回、身分切換及頁首對齊。

- **MUST** 經具名領域資料入口取得畫面所需的資源與操作結果。路由的搜尋、網址及導航依賴由 Routes 接線。
