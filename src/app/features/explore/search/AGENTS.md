# Explore 搜尋介面

- **Responsibility**　提供授權範圍內的搜尋互動。
- **Ownership**　搜尋輸入、送出的搜尋詞與結果呈現。
- **Boundary**　來源權限與排序由 Explore 查詢決定。
- **Dependencies**　Explore 公開契約、搜尋 RPC 與父層 UI 介面。網址中的搜尋詞由 Routes 透過 props 與回呼接線。
- **Public API**　經 Explore Feature 入口公開 ResourceSearch。
- **Placement**　搜尋 UI 及輸入互動放本模組。
- **Naming**　沿用 Search、Scope 與來源識別。
- **Runtime**　繼承 Feature 的客戶端可達約束。
- **Verification**　`pnpm firebase:exec 'pnpm exec playwright test tests/browser/workspace-navigation.spec.ts'`，核對切換 Scope 及撤權。

- **MUST** 切換操作者或搜尋範圍後，只呈現目前查詢的授權結果。結果連結使用來源資源的識別。

[Explore 章程](../../../../contexts/explore/CONTEXT.md)
