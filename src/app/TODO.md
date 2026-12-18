# app · 架構待辦

## 文件缺口 · 收窄頁面與版型的 RPC 權限

[目標架構](ARCHITECTURE.md) 將具名 RPC 列在功能層，但沒有列出父路由 Loader 例外。[Project](layouts/project/project-route.tsx) 與 [Repository](layouts/repository/repository-route.tsx) 的 Loader 都直接讀取公開容器摘要。

- [ ] 在依賴說明中分開列出 Feature 與 Loader。保留兩個具名唯讀入口，避免把例外擴大到任意查詢或寫入。

**驗收方式**　兩個既有摘要讀取可通過依賴檢查。新增 Layout 直接呼叫寫入 RPC 的反例應遭拒絕。
