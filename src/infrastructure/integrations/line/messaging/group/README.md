<a id="line-群組事件-adapter"></a>

# LINE Group Event Adapter

[Current Architecture · LINE Integration and Runtime Constraints](../../../../../../docs/development/architecture.md#line-整合與執行環境約束)

Group events must first undergo signature verification and filtering. Runtime, credentials, and public entry points inherit `../../AGENTS.md`.

- Group event → group-events; Group event → conversation-event; group-events (verification or leaving the group) → IAM.Account.
- group-events (attendance) → Group interaction transaction; Group interaction transaction → Account; Group interaction transaction → Repository authorization and Activity.
- Group interaction transaction → Resource Human participation decision; conversation-event (message or unsend) → Repository.Content; Group interaction transaction → Receipt and reply job.
- Content → Media reads and summary delivery.

[Identity, Time, and Reply Identification](../../../../../adapters/in/line/line-group-events.adapter.ts) · [Attendance Commands](../../../../../adapters/in/line/line-group-command.adapter.ts) · [Text Replies](line-group-reply.protocol.ts) · [Messages and Unsend](../../../../../adapters/in/line/line-conversation-event.adapter.ts) · [Bounded Downloads](line-conversation-content.server.ts) · [Summary Replies and Pushes](line-conversation-delivery.server.ts)

- Trim leading and trailing whitespace, split on consecutive whitespace → Check-in or check-out?; Check-in or check-out? (No) → No attendance intent; Check-in or check-out? (Yes) → Target field.
- Target field (omitted) → GroupCheckInIntent; Target field (single valid field, at most 512 UTF-16 units) → GroupCheckInIntent; Target field (invalid or multiple) → No attendance intent.

[Group Interaction](../../../../../bootstrap/operations/line-messaging/line-messaging-line-group-interaction.server.ts) handles deduplication, binding, authorization, applicable domain writes, and reply scheduling in the same transaction. Dispatch resulting events only after commit.

Wired by [Webhook Bootstrap](../../../../../bootstrap/operations/line-messaging/line-messaging-line-webhook.server.ts). Upstream Webhook [Payload Filtering](../../../../../adapters/in/line/line-payload.adapter.ts) identifies text mentioning the Bot via LINE's own `mention.isSelf`; typing plain text with the same name cannot substitute for a native mention.

First configure the test Channel according to [Platform Settings](../../../../../../docs/development/integrations/line/README.md), then follow [User Operations](../../../../../../docs/development/integrations/line/messaging-api/chat/group/WORKFLOW.md#使用者操作). For example, after mentioning the Bot, send the literal check-in command `簽到` with a Repository ID, open the MINI App, confirm location and verify the result in that repository's Activity. If it does not trigger, first check the mention, signature, event type, and reply token, then inspect [Group Interaction Records](../../../../../../docs/development/integrations/line/messaging-api/chat/group/CHECKLIST.md#驗收).

When extending commands, convert platform input in the inbound Adapter and wire the specific capability to its source operation according to [Existing Integration Steps](../../../../../../docs/development/integrations/line/messaging-api/chat/group/WORKFLOW.md#註冊能力與領域操作). [Webhook (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/webhook.test.ts) and [Group Interaction (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-interaction.test.ts) verify dispatch, deduplication, and replies.
