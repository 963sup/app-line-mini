# Flex Message

Official references: [Send Flex Messages](https://developers.line.biz/en/docs/messaging-api/using-flex-messages/) and [Flex Message elements](https://developers.line.biz/en/docs/messaging-api/flex-message-elements/).

Flex is a message object with `type: flex`, `altText` and `contents`. Contents are a bubble or carousel; a bubble has optional header, hero, body and footer blocks containing supported components. Use the official schema, not arbitrary HTML or CSS. Rendering can vary by client and device.

An action on a supported component is separate from the message format: Message sends text, Postback sends an event, URI opens a destination. Check the [official action matrix](https://developers.line.biz/en/docs/messaging-api/actions/) for each component. Quick Reply is a separate message property, not a Flex component. Do not infer success from a button tap.

Reuse the existing [Flex message builder](../../../../../../src/infrastructure/integrations/line/messaging/messages/flex/line-message.protocol.ts). Validate payloads and preview layout with the official Flex Message Simulator; verify real device rendering separately. Follow [LINE acceptance](../../CHECKLIST.md).
