# infrastructure

- **Responsibility**　提供技術機制與外部 Adapter。
- **Ownership**　持久化、訊息、HTTP、整合。
- **Boundary**　實作 Port 與平台協定，業務所有權仍在來源 Context，禁止匯入 Bootstrap、Routes 或 App。
- **Dependencies**　Core、Environments、Context 公開 Port／資料協定及本層技術模組，依架構矩陣限制。
- **Public API**　按技術目錄提供具名實作。
- **Placement**　有具體技術依賴的 I/O。
- **Naming**　以機制或平台命名。
- **Runtime**　特權實作標記 .server。
- **Verification**　`pnpm check:architecture` 與受影響整合案例，新增瀏覽器可達依賴時建置後執行 `pnpm check:bundle`。

- **MUST** Adapter、技術依賴或 Runtime 邊界變更時，查 [README](README.md) 的相關章節與平台規範。
