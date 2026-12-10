# 跨領域 UI

- **Responsibility**　組合具完整語意的領域 UI 與應用能力。
- **Ownership**　跨域顯示狀態、事件接線及具名插槽。
- **Boundary**　來源 Feature 維護領域互動、查詢契約與操作，Workflow 維護跨域步驟及恢復。
- **Dependencies**　公開 Feature、Widget、Workflow、客戶端契約、共用呈現工具及 shadcn。
- **Public API**　由各組合目錄的 `index.ts` 具名匯出。
- **Placement**　按跨域能力分組，頁面專用排版留在 Page。
- **Naming**　以使用者可辨識的能力命名。
- **Runtime**　繼承 App 的共享 React 約束。
- **Verification**　依根層按影響選測，驗證使用該組合的瀏覽器流程。

- **MUST** 以公開領域能力組合使用者任務。多步跨域異動、局部成功與重送交由 Workflow。
