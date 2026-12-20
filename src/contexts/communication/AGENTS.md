# Communication · L2

- **MUST** Apply the [shared decision procedure](../AGENTS.md) to this target partition. Channel governs endpoint eligibility and binding generations. Notification determines recipients, subscriptions and delivery intent.
- **MUST NOT** Let channel delivery failure reverse a source fact or revive an expired pairing.
- **SHOULD** Replay a queued delivery after unsubscribe and rebind.

- **MUST NOT** derive subscription eligibility or channel authority from a presentation preference. See [Platform](../platform/AGENTS.md).

## Channel adapters

### LINE ingress

- **MUST** Verify the raw Webhook signature before parsing. Preserve destination, event and group identity for replay. Translate Postbacks to named intents.
- **MUST NOT** Treat Bot presence, group membership or a Rich Menu selection as resource authorization.

### Telegram ingress

- **MUST** Verify the webhook secret before dispatch. Preserve bot and update identity. Validate Callback Query input and authenticate Mini App data at the appropriate entry when enabled.
- **MUST NOT** Trust client-supplied user IDs or equate Chat membership with resource access.
- **MUST** Match private callback sender and chat, allow only registered actions, and share the bot-scoped update reservation with message ingress.
- **MUST** Verify raw Mini App initData, including its hash and authentication time, before returning a minimal non-cacheable proof. Never create a Principal, link accounts, persist initData or issue credentials from this diagnostic endpoint.
- **MUST** Accept pairing and revocation commands only from direct private messages. Reject forwarded commands, other bots and mismatched senders. Return only a boolean for the optional signed link-status query.

### Reliable delivery

- **MUST** Preserve stable event and consumer identity. Check current lease ownership before settlement. Separate accepted, rejected and unconfirmed delivery. Test duplicate and late acknowledgments.
- **MUST NOT** Perform external delivery inside a replayable transaction or infer business completion from transport acceptance.
- **MUST** Gate delayed notifications on current source eligibility, a reserved attempt and an unexpired dispatch window. A bot-scoped diagnostic reservation authorizes only its original response.
- **MUST NOT** Infer consent from an identity proof or switch platforms after rejection, expiry or uncertain delivery.

### LINE delivery

- **MUST** Keep LINE retry keys bound to the pinned recipient and request. Recheck expiry after pinning before sending.

### Telegram diagnostics

- **MUST** Reserve the bot-scoped update before replying to a private ping or callback. Keep the reservation after an unconfirmed send.
- **MUST** Reserve one personal delivery per source event, check the current bot, recipient, consent version, source authorization and deadline, and keep uncertain attempts terminal. Send only the attendance result, without coordinates or account identifiers.
