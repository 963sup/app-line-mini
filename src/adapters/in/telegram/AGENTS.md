# Telegram ingress

- **MUST** Verify the webhook secret before dispatch. Preserve bot and update identity. Validate Callback Query input and authenticate Mini App data at the appropriate entry when enabled.
- **MUST NOT** Trust client-supplied user IDs or equate Chat membership with resource access.
- **MUST** Match private callback sender and chat, allow only registered actions, and share the bot-scoped update reservation with message ingress.
- **MUST** Verify raw Mini App initData, including its hash and authentication time, before returning a minimal non-cacheable proof. Never create a Principal, link accounts, persist initData or issue credentials from this diagnostic endpoint.
- **MUST** Accept pairing and revocation commands only from direct private messages. Reject forwarded commands, other bots and mismatched senders. Return only a boolean for the optional signed link-status query.
