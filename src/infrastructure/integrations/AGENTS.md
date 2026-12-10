# integrations

- **Responsibility**　維護外部平台協定與 SDK。
- **Ownership**　Firebase、LINE 及其他服務。
- **Boundary**　按平台封裝技術能力，跨平台業務接線由 Bootstrap 與來源 Context 管理。
- **Dependencies**　依賴環境、HTTP 和公開 Port。
- **Public API**　具名服務與瀏覽器安全入口。
- **Placement**　提供方 SDK、驗證、配置與傳輸。各平台內部安置見 [README](README.md)。
- **Naming**　依平台和能力命名。
- **Runtime**　特權憑證與瀏覽器 SDK 分離。
- **Verification**　按平台指南選用模擬器、Emulator 與契約測試，跨 Runtime 依賴另驗證 Bundle。

- **MUST** 以提供方實際協定決定 SDK 生命週期、權限、配額、取消、輸入輸出及重送語意；將外部資料視為未驗證，僅傳送達成已授權目的所需資料。依 [HTTP 規則](../http/AGENTS.md#外部請求與資源界限) 使用既有傳輸能力，不因 SDK 更新另建包裝框架。
