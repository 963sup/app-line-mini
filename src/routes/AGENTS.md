# routes

- Loader／BeforeLoad 可因預載重跑，只讀取或決定導航。以服務端驗證的 Principal 執行 RPC，expectedSubject 只比對會話；Path、Search、SSR 輸出與私有快取均須守住信任邊界。外部 HTTP 保留已發布的方法、狀態與回應。[路由契約](README.md)

- **MUST** 操作入口識別具體資源與意圖；同一公開分派必須在進入用例前驗證合法資源操作組合。HTTP/RPC 沿用來源契約及相同授權，禁止由 Tools 頁面定義新的跨域業務契約。
