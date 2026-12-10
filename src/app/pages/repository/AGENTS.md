# 儲存庫頁面

- **Responsibility**　組裝單一 Repository 及子資源頁面。
- **Ownership**　議題、檔案、合約等子資源頁面及內容配置。
- **Boundary**　來源 Owner 及 Repository 定位經路由契約，頁籤和返回連結由 Routes 提供，頁面可見性由授權結果決定。
- **Dependencies**　Repository 及相關 Context 的公開 Feature、父層 Pages 介面。
- **Public API**　對應 Repository Routes 使用的具名頁面元件。
- **Placement**　依子資源及旅程放置頁面，查詢及異動在來源 Feature。
- **Naming**　按資源及使用者任務命名，例如 `issue-details-page.tsx`。
- **Runtime**　繼承 Pages 約束。
- **Verification**　依 `tests/browser/repositories.spec.ts` 及受影響子資源流程驗證直連、返回與拒絕。

- **MUST** 保留 Insights 主頁籤與 Pulse 的 `/pulse` 入口，依各子頁的資料來源組裝摘要。[Insights 組裝規格](../../../../docs/architecture/repository-insights-ui-spec.md)
