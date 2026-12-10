# functions

- **Responsibility**　提供應用內 RPC。
- **Ownership**　Start Server Function 與輸入驗證。
- **Boundary**　身分來自服務端驗證，`subject`／`expectedSubject` 只做會話一致性比對，禁止把呼叫者欄位當可信 Principal。
- **Dependencies**　使用 Bootstrap、來源契約及 Start middleware。
- **Public API**　具名 createServerFn 宣告。
- **Placement**　RPC 輸入、身份比對與結果傳回。
- **Naming**　<operation>.functions.ts。
- **Runtime**　Start 產生瀏覽器 RPC stub，特權匯入僅在 server handler 使用，Router 掃描排除 `functions`。
- **Verification**　`pnpm check:contracts`、`pnpm typecheck`，Runtime 變更另驗證建置 Import Protection 及 RPC 拒絕分支。
