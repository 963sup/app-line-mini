<a id="content-操作組裝"></a>

# Content operation composition

[Announcements](announcement.server.ts) wire authorized Repositories, announcements, and IAM read receipts into one transaction. Repository [announcement use case](../../../contexts/collaboration/repository/application/commands/announcement/manage-announcement.ts) determines source generation and publication status; [queries](../../../contexts/collaboration/repository/application/queries/announcement/read-announcement-feed.ts) limit candidate counts and recheck disclosure eligibility.

[Digest subscriptions](digest-subscription.server.ts) and [LINE interaction](../line-messaging/line-conversation.server.ts) share [group conversation use cases](../../../contexts/communication/channel/application/commands/conversation-services/conversation/operate-conversation.ts). [Scheduling](../line-messaging/conversation-digest.server.ts) wires time, source, private messaging, caching, and delivery to [daily digests](../../../contexts/communication/channel/application/commands/conversation-services/conversation/scheduled-digest.ts). Model work runs between two authorization snapshots.

[Group capability integration](../../../../docs/development/integrations/line/messaging-api/chat/group/README.md) · [Dependency direction](../../../../docs/development/architecture.md#context-公開契約與依賴反轉)
