# Telegram Integration

[現行架構 · 外部 SDK 套件](../../../../docs/development/architecture.md#外部-sdk-套件)

[Server capabilities](index.server.ts) create isolated grammY clients and send plain text to a caller-authorized chat. Importing modules never contacts Telegram, registers a webhook or starts polling.

## Optional private health check

1. Configure Firebase Admin and server-only `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET`. Use an independent random secret (for example 32 random bytes encoded as base64url). Never expose either value in browser configuration or logs.
2. Configure Firestore TTL on `telegramUpdateReceipts.expiresAt` for cleanup. Keep client reads and writes denied. Only the bot ID, update ID and expiry are stored. Without TTL, records persist.
3. Deploy the [POST route](../../../routes/api/telegram/webhook/route.ts) over HTTPS. For a dedicated bot, call [setWebhook](https://core.telegram.org/bots/api#setwebhook) with the deployment URL ending in `/api/telegram/webhook`, the matching `secret_token` and `allowed_updates` set to `["message"]`. This replaces the bot's existing webhook and excludes polling.
4. Inspect getWebhookInfo, then send `/ping` privately and expect one `pong`. Other updates are acknowledged without action. No account linking, Mini App identity or business permissions are inferred.

The handler rejects missing configuration (503), invalid secrets (403) and malformed JSON or IDs (400). A Firestore create reserves one attempt per bot and update before sending. Storage errors return 503. Duplicate deliveries return 204. A crash after reservation or an unconfirmed send (502) can lose a reply. Replays do not resend while the receipt exists. Expiry is set to 48 hours. This policy is for diagnostics only.

[Contract tests](../../../../tests/contract/telegram.test.ts) use in-process substitutes for storage and Telegram transport.
