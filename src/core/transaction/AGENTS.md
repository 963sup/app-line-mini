# transaction

- **Responsibility**　定義共用交易範圍。
- **Ownership**　TransactionScope 協定。
- **Boundary**　只暴露交易範圍協定，Firestore Transaction 由伺服器 Adapter 管理。
- **Dependencies**　只依賴 core。
- **Public API**　`scope.ts` 的 `TransactionScope` 與 `transactionScopeBrand`。
- **Placement**　只收跨 Port 的交易語意。
- **Naming**　以 scope 或交易能力命名。
- **Runtime**　品牌符號識別協定範圍；開始、提交、回滾與重試由交易執行端負責。
- **Verification**　`pnpm typecheck`，跨域提交與回滾依整合測試驗收。
