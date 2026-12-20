# Webhook events

Official references: [Receive messages](https://developers.line.biz/en/docs/messaging-api/receiving-messages/) and [Verify webhook signature](https://developers.line.biz/en/docs/messaging-api/verify-webhook-signature/).

Verify the signature against the unmodified request body with the correct Messaging API Channel secret before interpreting events. Distinguish `source.type` user, group and room; a group or room ID is not a user ID. Event availability depends on chat context. Use `webhookEventId` to detect duplicates; redelivery can arrive out of order and is not guaranteed. Reply tokens are single-use and time-limited; do not treat a failed or expired reply as permission to repeat a source operation.

Reuse the [inbound adapter](../../../../../../src/adapters/in/line/line-receive.server.ts) and [source authority](../../../../../architecture/adr/0002-line-operation-authority.md). Follow [LINE policies](../../POLICIES.md) and [behavioral verification](../../ORACLES.md).
