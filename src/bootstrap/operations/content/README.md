# Content 操作組裝

[公告](announcement.server.ts)將授權後的儲存庫、公告與 IAM 已讀能力接到同一交易。Repository [公告用例](../../../contexts/repository/application/commands/announcement/manage-announcement.ts)決定來源世代及發布狀態，[查詢](../../../contexts/repository/application/queries/announcement/read-announcement-feed.ts)限制候選數量並重驗揭露資格。

[摘要訂閱](digest-subscription.server.ts)與 [LINE 互動](../line-messaging/line-conversation.server.ts)共用 [群聊用例](../../../contexts/repository/application/commands/conversation/operate-conversation.ts)。[排程](../line-messaging/conversation-digest.server.ts)為 [每日摘要](../../../contexts/repository/application/commands/conversation/scheduled-digest.ts)接入時間、來源、私訊、快取及派送能力。模型工作在兩次授權快照之間執行。

[操作組裝指引](../README.md) · [群組能力接入](../../../../docs/development/integrations/line/group-integration.md) · [依賴方向](../../../../docs/development/architecture.md#context-公開契約與依賴反轉)
