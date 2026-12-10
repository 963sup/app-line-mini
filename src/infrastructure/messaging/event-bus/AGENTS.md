# event-bus

- **Responsibility**　負責事件保存與投遞。
- **Ownership**　事件保存、投遞紀錄與確認機制，事件業務語意由 Repository 契約定義。
- **Boundary**　只按來源事件契約投遞，訂閱業務與跨域接線由 Bootstrap 注入。
- **Dependencies**　依賴事件 Port、交易協定與持久化整合。
- **Public API**　`repository/repository-event-bus.server.ts` 的 `firestoreEventBus`。
- **Placement**　事件提交後發送與投遞確認。
- **Naming**　以事件來源命名。
- **Runtime**　Server。
- **Verification**　`pnpm firebase:exec 'node --test tests/integration/issue-achievement.test.ts'`，核對提交後投遞與單一訂閱失敗復原。
