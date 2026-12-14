# Page Routes

TanStack Router 的頁面入口負責 URL、Path/Search、Loader、BeforeLoad、導航與 Outlet 接線；業務互動由 App 的具名 Page、Layout、Feature 持有。

- [_mini-app/](./_mini-app/README.md)：現有無路徑父路由與全部 Mini App 頁面，保留登入、Session、Query Client 與導覽生命週期。

由 [Vite](../../../vite.config.ts) 的 Virtual File Routes 掛載此目錄（空 URL prefix）與 `src/routes/api/`（`/api` prefix），共享 `src/routes/__root.tsx`。沿用 Directory Routes 命名及原有 Route ID，不將資料夾位置暴露為 URL。帶 `-` 前綴的相鄰輔助檔排除掃描。Server Functions 由 Start 編譯，不屬於路由樹。不要手動修改生成檔。

[App](../README.md) · [傳輸入口](../../routes/README.md)
