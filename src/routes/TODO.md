# routes · 架構待辦

## 文件缺口 · 區分可掃描路由與內部 Handler

[目標樹](ARCHITECTURE.md) 漏列 [api/handlers/](api/handlers/)。依 [Routes 規則](README.md)，該目錄排除於檔案路由掃描之外，functions/ 也不掛載到路由樹。

- [ ] 在 api/ 下標明 handlers/ 的用途與掃描排除規則，並分開說明 HTTP 公開入口與內部 RPC。

**驗收方式**　比對產生的路由樹，確認公開 API 仍可定址，handlers/ 和 functions/ 沒有獨立 URL。
