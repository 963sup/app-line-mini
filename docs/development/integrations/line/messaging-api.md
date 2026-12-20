# Messaging API

Use the [official Messaging API reference](https://developers.line.biz/en/reference/messaging-api/) as the platform contract. Choose chat context, event, action, message format and delivery independently; see [LINE SPEC](spec.md).

| Capability           | Guide                                     |
| -------------------- | ----------------------------------------- |
| One-on-one chat      | [Private chat](messaging-api.md#private-spec)      |
| Group chat           | [Group integration](group.md) |
| Message presentation | [Flex Message](messaging-api.md#flex-spec)              |
| Persistent menu      | [Rich Menu](messaging-api.md#rich-menu-spec)            |
| Incoming events      | [Webhook](messaging-api.md#webhook-spec)                |

<a id="private-spec"></a>

## One-on-one chat

Official references: [Webhook events](https://developers.line.biz/en/docs/messaging-api/receiving-messages/) and [Sending messages](https://developers.line.biz/en/docs/messaging-api/sending-messages/).

A private chat event uses `source.type: user`. Resolve the verified user, not a display name. Message and Postback events are different triggers. Reply uses the event's reply token; Push uses an eligible user destination. Do not assume every user can receive Push. A private chat can display Text, Flex and Quick Reply; the official-account Rich Menu provides persistent entry links.

Project wiring: [registration adapter](../../../../src/contexts/governance/adapters/inbound/line/line-registration.server.ts), [personal adapter](../../../../src/contexts/communication/adapters/inbound/line/line-personal.adapter.ts), and [current registration procedure](README.md#從註冊到登入). New commands follow the [LINE workflow](workflow.md); these platform capabilities do not activate new commands.

<a id="webhook-spec"></a>

## Webhook events

Official references: [Receive messages](https://developers.line.biz/en/docs/messaging-api/receiving-messages/) and [Verify webhook signature](https://developers.line.biz/en/docs/messaging-api/verify-webhook-signature/).

Verify the signature against the unmodified request body with the correct Messaging API Channel secret before interpreting events. Distinguish `source.type` user, group and room; a group or room ID is not a user ID. Event availability depends on chat context. Use `webhookEventId` to detect duplicates; redelivery can arrive out of order and is not guaranteed. Reply tokens are single-use and time-limited; do not treat a failed or expired reply as permission to repeat a source operation.

Reuse the [inbound adapter](../../../../src/contexts/communication/adapters/inbound/line/line-receive.server.ts) and [source authority](../../../architecture/adr/0002-line-operation-authority.md). Follow [LINE policies](policies.md) and [behavioral verification](oracles.md).

<a id="flex-spec"></a>

## Flex Message

Official references: [Send Flex Messages](https://developers.line.biz/en/docs/messaging-api/using-flex-messages/) and [Flex Message elements](https://developers.line.biz/en/docs/messaging-api/flex-message-elements/).

Flex is a message object with `type: flex`, `altText` and `contents`. Contents are a bubble or carousel; a bubble has optional header, hero, body and footer blocks containing supported components. Use the official schema, not arbitrary HTML or CSS. Rendering can vary by client and device.

An action on a supported component is separate from the message format: Message sends text, Postback sends an event, URI opens a destination. Check the [official action matrix](https://developers.line.biz/en/docs/messaging-api/actions/) for each component. Quick Reply is a separate message property, not a Flex component. Do not infer success from a button tap.

Reuse the existing [Flex message builder](../../../../src/infrastructure/integrations/line/messaging/messages/flex/line-message.protocol.ts). Validate payloads and preview layout with the official Flex Message Simulator; verify real device rendering separately. Follow [LINE acceptance](checklist.md).

<a id="rich-menu-spec"></a>

## Rich Menu

Official reference: [Rich menus overview](https://developers.line.biz/en/docs/messaging-api/rich-menus-overview/). A Rich Menu is an official-account chat surface with an image, tappable areas and a chat bar. It is not a group menu or a Flex Message, and is unavailable on desktop LINE. Each area uses a supported action; URI opens a destination and Rich Menu Switch changes menus through aliases. Do not interpret a switch as a business command.

Use the [existing implementation and publishing guide](../../../../src/infrastructure/integrations/line/messaging/rich-menu/README.md) and [product design](../../../design/line/rich-menu.md). Select the application entry using [LINE SPEC](spec.md#application-entries). Keep publication, target Channel and readback separate from rendering; no publication without authorization.
