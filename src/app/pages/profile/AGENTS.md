# Profile 頁面

- **Responsibility**　組裝本人與指定帳戶的 Profile 頁面。
- **Ownership**　Profile 分頁、頁首與來源功能組合。
- **Boundary**　頁面主人與 Session 查閱者分別定位，業務可見性由來源 Feature 及用例提供。
- **Dependencies**　Account、Repository 公開 Feature 與父層頁面契約。
- **Public API**　供對應 Profile Route 使用的頁面匯出。
- **Placement**　Profile 專用組裝在本層，互動在 Features。
- **Naming**　沿用 accountId、following、followers、stars 與 achievements。
- **Runtime**　繼承 Pages 的共享 React 約束。
- **Verification**　`pnpm firebase:exec 'pnpm exec playwright test tests/browser/profile.spec.ts'`，核對他人頁面與私人資料邊界。

- **MUST** Profile 透過 Account 的公開介面組裝 `?tab=following` 與 `?tab=followers`。網址中的帳戶只定位頁面主人，操作者由 Session 取得。
- **MUST** Profile 透過 Repository 的公開介面組裝 `?tab=stars`，查詢對象為頁面主人的帳戶 ID，讀取權依目前操作者評估。
- **MUST** 成就分頁與側欄摘要沿用 Account 的本人讀取權與授予紀錄。
