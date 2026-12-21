# communication

[領域索引](../../../docs/domain/README.md) · [架構](../ARCHITECTURE.md) · [區域規則](AGENTS.md)

## 通訊端點與群組

[模型](../../../docs/domain/channel.model.md) · [不變量與驗收](../../../docs/domain/channel.invariants.md)

## 訂閱、提醒與收件匣

[模型](../../../docs/domain/notification.model.md) · [不變量與驗收](../../../docs/domain/notification.invariants.md)

## Adapter entry points

- [Issue closure notifications](adapters/outbound/messaging/line/messaging-line-issue-closure.server.ts) convert independently approved Repository and Channel facts into bilingual Notification messages and redelivery identities.

- [LINE receiver](../../interfaces/webhooks/line/line-receive.server.ts) uses raw-body signature verification and job selection injected by [composition root](../../bootstrap/operations/line-messaging/line-messaging-receive.server.ts). Record Bot departures before accepting work. Mention filtering applies to [group commands](adapters/inbound/line/line-group-events.adapter.ts); [conversation source](adapters/inbound/line/line-conversation-event.adapter.ts) uses verified original events. IAM.Account maintains binding facts; resource sources determine authorization.
- [Delivery jobs](adapters/outbound/messaging/line/messaging-line-delivery.server.ts) acquire leases, recheck source, fix the request, then send through [LINE transport](../../infrastructure/integrations/line/messaging/delivery/line-push.server.ts) and update state using receipts.
- [Telegram inbound](../../interfaces/webhooks/telegram/telegram-webhook.server.ts) verifies secret and private-chat identity. [Reply](adapters/outbound/messaging/telegram/messaging-telegram-ping.server.ts) first obtains Bot-scoped deduplication receipt, then sends pong. This health check establishes no business permissions.
