# Content 操作組裝

[現行架構 · Context 公開契約與依賴反轉](../../../../docs/development/architecture.md#context-公開契約與依賴反轉)

[群組綁定操作](../account/line-group-bindings.server.ts)將 Firestore 交易適配為 Account 綁定 Port。Webhook 呼叫查核及離群入口，[群組設定 HTTP 接線](../account/group-binding/manage-group-binding.server.ts)經身分及資源管理權查核後呼叫綁定用例。Repository 透過同一組裝依賴取得綁定資料。

本目錄沿用[操作組裝指引](../README.md)。入口、設定、操作範例及拒絕情境集中在[群組能力接入](../../../../docs/development/line-group-integration.md)。增加操作時由同一交易範圍注入所需 Port，並跑該指南的整合與瀏覽器驗收。

[摘要訂閱](digest-subscription.server.ts)接入對話政策交易，群聊事件與摘要派送由 [LINE 接線](../line-messaging/line-conversation.server.ts)協調。
