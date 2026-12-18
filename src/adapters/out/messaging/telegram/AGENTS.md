# Telegram diagnostics

- **MUST** Reserve the bot-scoped update before replying to a private ping or callback. Keep the reservation after an unconfirmed send.
- **MUST** Reserve one personal delivery per source event, check the current bot, recipient, consent version, source authorization and deadline, and keep uncertain attempts terminal. Send only the attendance result, without coordinates or account identifiers.
