# operation

- **Responsibility**　定義操作契約形狀。
- **Ownership**　跨傳輸契約型別，具名用例的 schema、ID 與 HTTP metadata 由來源 Context 提供。
- **Boundary**　只定義契約形狀，禁止依賴 Routes、Bootstrap 或具體用例。
- **Dependencies**　框架獨立的驗證協定。
- **Public API**　`contract.ts` 的 `OperationContract`、`OperationDispatch`，用法見 [README](README.md)。
- **Placement**　共用傳輸形狀；具名操作可接 Command 或 Query，處理器由入口組裝。
- **Naming**　以操作詞彙命名。
- **Runtime**　Shared。
- **Verification**　操作清冊由架構檢查內含的 `pnpm check:contracts` 核對，行為依具名契約驗證。

- **MUST** 依[七項業務操作語意](../../contexts/README.md#七項業務操作語意)區分傳輸契約與來源用例的責任；不得將 Actor、Authorization、Policy、State 或 Event 一律新增為輸入欄位或 Core 執行機制。authentication metadata 不是資源授權結果，具名用例負責實際業務決策。
