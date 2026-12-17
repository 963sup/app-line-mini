# Telegram ingress

- **MUST** Verify the webhook secret before dispatch. Preserve bot and update identity. Validate Callback Query input and authenticate Mini App data at the appropriate entry when enabled.
- **MUST NOT** Trust client-supplied user IDs or equate Chat membership with resource access. These rules activate no new handlers.
