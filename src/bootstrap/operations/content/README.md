<a id="content-操作組裝"></a>

# Content operation composition

[Announcements](content-announcement.server.ts) wire authorized Repositories, announcements, and IAM read receipts into one transaction. Repository [announcement use case](../../../contexts/collaboration/application/repository-manage-announcement.command.ts) determines source generation and publication status; [queries](../../../contexts/collaboration/application/repository-read-announcement-feed.query.ts) limit candidate counts and recheck disclosure eligibility.

[Digest subscriptions](content-digest-subscription.server.ts) and [LINE interaction](../line-messaging/line-messaging-line-conversation.server.ts) share [group conversation use cases](../../../contexts/communication/application/channel-operate-conversation.command.ts). [Scheduling](../line-messaging/line-messaging-conversation-digest.server.ts) wires time, source, private messaging, caching, and delivery to [daily digests](../../../contexts/communication/application/channel-scheduled-digest.command.ts). Model work runs between two authorization snapshots.

[Group capability integration](../../../../docs/development/integrations/line/messaging-api/chat/group/README.md) · [Dependency direction](../../../../docs/development/architecture.md#context-公開契約與依賴反轉)
