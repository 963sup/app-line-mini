# events

- **Responsibility**　組裝事件消費者。
- **Ownership**　訂閱登記與事件協作。
- **Boundary**　訂閱表只負責接線，來源 Context 定義事件，消費 Context 判定業務效果，Event Bus 處理投遞。
- **Dependencies**　依賴來源事件及 Bootstrap 已組裝 Handler。
- **Public API**　`repository-event-bus.server.ts` 的 `repositoryEventBus`。
- **Placement**　事件消費者註冊。
- **Naming**　採來源事件名。
- **Runtime**　Server。
- **Verification**　`pnpm firebase:exec 'node --test tests/integration/issue-achievement.test.ts'`，再依訂閱變更選 Notification 與 LINE 群組案例。
