# Telegram Integration

[現行架構 · 外部 SDK 套件](../../../../docs/development/architecture.md#外部-sdk-套件)

[Server capabilities](index.server.ts) create isolated grammY clients and send plain text to a caller-authorized chat. Importing modules never contacts Telegram, registers a webhook or starts polling.

## Optional private health check

[Bootstrap](../../../bootstrap/operations/telegram/webhook.server.ts) binds the [authenticated ingress](../../../adapters/in/telegram/webhook.server.ts) to the [single-attempt ping responder](../../../adapters/out/integrations/telegram-ping.server.ts) with a bot-scoped receipt. The [sender](messaging.server.ts) validates configuration, exposes only the bot ID and send capability, and creates the SDK client only on send.

- Webhook validation （Missing configuration）→ 503；Webhook validation （Invalid secret）→ 403；Webhook validation （Over 4.5 MiB, malformed JSON or invalid ID）→ 400。
- Webhook validation （Other valid updates）→ 204 without sending；Webhook validation （Private /ping）→ Firestore create for bot ID and update ID；Firestore create for bot ID and update ID （Duplicate）→ 204 without sending。
- Firestore create for bot ID and update ID （Storage error）→ 503；Firestore create for bot ID and update ID （Created）→ Attempt one pong；Attempt one pong （Confirmed）→ 204。
- Attempt one pong （Unconfirmed）→ 502；502 （Replay while receipt exists）→ 204 without sending。

1. Configure Firebase Admin and server-only `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET`. Use an independent random secret (for example 32 random bytes encoded as base64url). Never expose either value in browser configuration or logs.
2. Configure Firestore TTL on `telegramUpdateReceipts.expiresAt` for cleanup. Keep client reads and writes denied. Only the bot ID, update ID and expiry are stored. Without TTL, records persist.
3. Deploy the [POST route](../../../routes/api/telegram/webhook/route.ts) over HTTPS. For a dedicated bot, call [setWebhook](https://core.telegram.org/bots/api#setwebhook) with the deployment URL ending in `/api/telegram/webhook`, the matching `secret_token` and `allowed_updates` set to `["message"]`. This replaces the bot's existing webhook and excludes polling.
4. Inspect getWebhookInfo, then send `/ping` privately and expect one `pong`. Other updates are acknowledged without action. No account linking, Mini App identity or business permissions are inferred.

The receipt expires after 48 hours. A crash after reservation or an unconfirmed send can lose the reply. This policy applies only to diagnostics.

[Contract tests](../../../../tests/contract/telegram.test.ts) use in-process substitutes for storage and Telegram transport.
