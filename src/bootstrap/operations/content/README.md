# Content 操作組裝

[現行架構 · Context 公開契約與依賴反轉](../../../../docs/development/architecture.md#context-公開契約與依賴反轉)

[群組綁定操作](../account/line-group-bindings.server.ts)將 Firestore 交易適配為 Account 綁定 Port。Webhook 呼叫查核及離群入口，[群組設定 HTTP 接線](../account/group-binding/manage-group-binding.server.ts)經身分及資源管理權查核後呼叫綁定用例。Repository 透過同一組裝依賴取得綁定資料。

新增操作，沿用操作組裝指引 → 依群組能力指南核對入口、設定、操作與拒絕情境；依群組能力指南核對入口、設定、操作與拒絕情境 → 同一交易範圍注入所需 Port；同一交易範圍注入所需 Port → 整合驗收；同一交易範圍注入所需 Port → 瀏覽器驗收。

[操作組裝指引](../README.md) · [群組能力接入](../../../../docs/development/integrations/line/group-integration.md)

[摘要訂閱](digest-subscription.server.ts)接入對話政策交易，群聊事件與摘要派送由 [LINE 接線](../line-messaging/line-conversation.server.ts)協調。
