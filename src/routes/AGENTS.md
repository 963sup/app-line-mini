# routes

- **MUST** Loader／BeforeLoad 只讀取或決定導航，容許預載重跑；以服務端驗證的 Principal 執行 RPC，expectedSubject 只比對會話；Path、Search、SSR 輸出及私有快取守住信任邊界。[路由契約](README.md)

## Operation 傳輸邊界

- **MUST** 將 HTTP、RPC 等正式入站操作映射至來源具名 Operation，驗證輸入、可信 Principal、資源定位與合法 Resource × Action；同一公開分派在進入用例前驗證合法組合。
- **MUST** 同一業務意圖的不同傳輸沿用來源契約、用例及授權，保留已發布方法、路徑、狀態碼及相容格式；明確區分業務操作與平台協定。
- **MUST NOT** 在 Route、Loader 或 Adapter 實作業務政策、狀態轉移及平行業務邏輯，或由 Tools 頁面反向定義跨域業務契約。
- **MUST** 依 [路由契約](README.md) 與 [Operation 開發指南](../../docs/development/operations.md) 核對正式入口、輸入拒絕及來源結果。
