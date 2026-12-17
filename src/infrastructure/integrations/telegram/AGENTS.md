# Telegram

- **MUST** Verify the webhook secret before dispatch. For any enabled Callback Query or Mini App entry, validate the applicable origin and identity evidence before mapping intent. Chat membership grants no resource access. Keep Bot API credentials and grammY runtime clients on the server; do not import the SDK into browser or business layers.
- **MUST NOT** Initialize, register a webhook, start polling or send messages merely by importing an Integration entry.
