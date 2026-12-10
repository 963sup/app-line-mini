# identity

- **Responsibility**　定義共用操作者身分表示。
- **Ownership**　已驗證 Principal 的型別。
- **Boundary**　只表示已驗證主體，憑證驗證與會話建立由伺服器整合及 Bootstrap 接入。
- **Dependencies**　只依賴 core。
- **Public API**　`principal.ts` 的 `Principal`，`subject` 表示 Firebase UID。
- **Placement**　只傳遞已驗證身分；請求內的 expectedSubject 僅供一致性比對。
- **Naming**　沿用 Actor、Subject、Principal 的既有語意。
- **Runtime**　Shared。
- **Verification**　`pnpm typecheck`，身分行為由 IAM 政策測試及伺服器入口測試驗證。
