# bootstrap

- **Responsibility**　作為唯一組裝根。
- **Ownership**　操作、事件與依賴提供者。
- **Boundary**　只組裝來源用例及具體 Port。業務不變量由 Context 判定，傳輸映射由 Routes 維護。
- **Dependencies**　依[架構矩陣](../../docs/development/architecture.md#靜態依賴)與 [Bootstrap 依賴白名單](README.md#依賴白名單)，只依賴 core、contexts 公開入口、infrastructure 及 environments。
- **Public API**　index.server.ts 和具名操作子路徑。
- **Placement**　組裝跨邊界呼叫、交易及共享身分。
- **Naming**　以使用案例與角色命名。
- **Runtime**　Server。
- **Verification**　依根層選測，從受影響 HTTP／RPC 入口驗證相同用例、授權與交易結果。

- **MUST** 用例、Port、事件或交易接線變更時查 [README](README.md) 對應章節。
- **MUST** 依實際用例組裝 Port、交易及訂閱；業務政策、資料所有權及狀態轉移留在來源 Context，技術實作留在 Infrastructure。不得以組裝根取代來源業務用例。

## 組裝生命週期

- **MUST** 依資源實際生命週期組裝：可安全並行重用的 SDK Client／無狀態依賴可跨請求共用；Principal、請求資料、交易 Scope、事件處理狀態只能留在相應執行範圍，不得捕捉於全域可變實例。不得假設部署程序僅處理單一請求或持續存活。
- **SHOULD** 依具名用例直接注入最小所需 Port，按需初始化昂貴依賴；不建立全庫服務定位器或只為統一形式的工廠。實際共用組裝才抽取，業務協調仍由來源用例定義。
