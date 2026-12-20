# One-on-one chat

Official references: [Webhook events](https://developers.line.biz/en/docs/messaging-api/receiving-messages/) and [Sending messages](https://developers.line.biz/en/docs/messaging-api/sending-messages/).

A private chat event uses `source.type: user`. Resolve the verified user, not a display name. Message and Postback events are different triggers. Reply uses the event's reply token; Push uses an eligible user destination. Do not assume every user can receive Push. A private chat can display Text, Flex and Quick Reply; the official-account Rich Menu provides persistent entry links.

Project wiring: [registration adapter](../../../../../../../src/adapters/in/line/line-registration.server.ts), [personal adapter](../../../../../../../src/adapters/in/line/line-personal.adapter.ts), and [current registration procedure](../../../README.md#從註冊到登入). New commands follow the [LINE workflow](../../../WORKFLOW.md); these platform capabilities do not activate new commands.
