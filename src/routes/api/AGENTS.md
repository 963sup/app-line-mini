# api

- **Responsibility**　維護既有外部 HTTP 協議。
- **Ownership**　Server Routes 與 handlers。
- **Boundary**　維持對外方法、路徑、身分政策、狀態及回應契約。HTTP 映射不重寫業務規則。
- **Dependencies**　使用來源契約、Bootstrap 操作及 HTTP Adapter。
- **Public API**　原生 Route 的 `server.handlers` 與具名 HTTP handler，清單見 [README](README.md)。
- **Placement**　路徑參數、HTTP 方法、狀態碼及回應。
- **Naming**　路由按資源 URL 定位，獨立 Adapter 採 `<operation>.http.server.ts`。
- **Runtime**　HTTP handler 在伺服器執行，Router 掃描排除 `handlers`。
- **Verification**　pnpm check:api-docs 與 pnpm check:contracts。
