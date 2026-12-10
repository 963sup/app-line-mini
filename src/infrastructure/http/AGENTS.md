# http

- **Responsibility**　提供共用 HTTP 機制。
- **Ownership**　請求、中介層、外部請求和回應。
- **Boundary**　HTTP 與 RPC 共用技術機制不持有資源政策，錯誤處理遵守根層規則。
- **Dependencies**　依賴協定及框架傳輸原語。
- **Public API**　具名 HTTP helper 與 middleware。
- **Placement**　跨傳輸共用的 HTTP 邊界組件。
- **Naming**　以協定與方法命名。
- **Runtime**　服務端讀寫使用 .server。
- **Verification**　`pnpm check:architecture` 及 HTTP／RPC 契約測試，核對狀態、快取、原始診斷與敏感資料邊界。

## 外部請求與資源界限

- **MUST** 外部 I/O 依操作及部署期限有有限等待時間，沿用具名 HTTP 機制及原生 Fetch／AbortSignal；呼叫端需要取消時保持取消與逾時界限，不能以其中一項意外移除另一項。依實際入口限制不受信任的資料量、串流與媒體處理，保留合法請求的協定語意。
- **MUST** 重試只適用已知可恢復且可安全重送的操作，副作用或計費結果未確認時由來源協定決定恢復，不在 HTTP helper 隱性重送。外部回應依信任邊界核對狀態、格式及所需欄位。
- **MUST** 私有回應採符合身分隔離的快取策略；外部請求的 URL、轉址與憑證依平台允許範圍控制，不將使用者提供的目的地或回應內容視為可信，不將敏感資料帶入公開錯誤。
