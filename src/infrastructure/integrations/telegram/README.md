# Telegram Integration

[Current architecture · External SDK packages](../../../../docs/development/architecture.md#外部-sdk-套件)

[Bot creation](telegram-bot.server.ts) and [message delivery](telegram-messaging.server.ts) create isolated grammY clients and send plain text to a caller-authorized chat. Importing modules never contacts Telegram, registers a webhook or starts polling.

## Optional private health check

[Bootstrap](../../../bootstrap/operations/telegram/telegram-webhook.server.ts) binds the [authenticated ingress](../../../adapters/in/telegram/telegram-webhook.server.ts) to the [single-attempt ping responder](../../../adapters/out/messaging/telegram/messaging-telegram-ping.server.ts) with a bot-scoped receipt. The [sender](telegram-messaging.server.ts) validates configuration, exposes the bot ID and bound transport functions, and creates the SDK client only on send.

- Webhook validation （Missing configuration）→ 503；Webhook validation （Invalid secret）→ 403；Webhook validation （Over 4.5 MiB, malformed JSON or invalid ID）→ 400。
- Webhook validation （Other valid updates）→ 204 without sending；Webhook validation （Private /ping）→ Firestore create for bot ID and update ID；Firestore create for bot ID and update ID （Duplicate）→ 204 without sending。
- Firestore create for bot ID and update ID （Storage error）→ 503；Firestore create for bot ID and update ID （Created）→ Attempt one pong；Attempt one pong （Confirmed）→ 204。
- Attempt one pong （Unconfirmed）→ 502；502 （Replay while receipt exists）→ 204 without sending。

1. Configure Firebase Admin and server-only `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET`. Use an independent random secret (for example 32 random bytes encoded as base64url). Never expose either value in browser configuration or logs.
2. Configure Firestore TTL on `telegramUpdateReceipts.expiresAt` for cleanup. Keep client reads and writes denied. Only the bot ID, update ID and expiry are stored. Without TTL, records persist.
3. Deploy the [POST route](../../../routes/api/telegram/webhook/route.ts) over HTTPS. For a dedicated bot, call [setWebhook](https://core.telegram.org/bots/api#setwebhook) with the deployment URL ending in `/api/telegram/webhook`, the matching `secret_token` and `allowed_updates` set to `["message","callback_query"]`. This replaces the bot's existing webhook and excludes polling.
4. Inspect getWebhookInfo, then send `/ping` privately and expect one `pong`. Tap Ping and expect a pong callback acknowledgement. The settings:v1 callback explains how to select a destination. No account linking, Mini App identity or business permissions are inferred.

The receipt expires after 48 hours. A crash after reservation or an unconfirmed send can lose the reply. This applies to webhook replies. If pairing does not complete, restart in the original private LINE chat.

[Contract tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/telegram.test.ts) use in-process substitutes for storage and Telegram transport.

## Read-only Mini App identity

POST the original Telegram.WebApp.initData string as text/plain to /api/telegram/identity (16 KiB maximum). The server verifies the Telegram HMAC using the configured bot token and accepts auth_date from now minus 300 seconds through now. Duplicate fields, invalid signatures, future or stale dates and invalid users fail closed. A successful response contains only botId, userId and authenticatedAt (Unix seconds) and is not cacheable.

The proof can be replayed within this window. It grants no session, account link, subscription or permission. Never use the returned JSON as bearer credentials. See [Telegram validation](https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app).

## Private pairing and notification controls

1. Send 通知設定 to the LINE official account in a private conversation. Choose 綁定 Telegram in the Flex card. Never share a code or use another person's code.
2. Paste the resulting /link command in the private bot chat. Return its 確認 Telegram command to the original LINE chat. Both steps expire five minutes after issuance. Only challenge digests are stored. The link itself does not enable delivery.
3. Choose 使用 Telegram in the card for future personal shortcut check-in and check-out results. 使用 LINE switches back. 關閉通知 disables both. Telegram /stop or LINE 解除 Telegram removes the mapping. Rebinding requires fresh consent. Group messages cannot complete these steps.
4. Use /help or the settings button on /ping for instructions. A signed Mini App identity request with X-Telegram-Link-Status set to 1 returns only a linked boolean for that bot and chat. No account ID, session or permission is returned.

After source commit, the shortcut attempts its own queued Telegram event. The existing maintenance endpoint remains scheduled once daily. It can recover only still-valid work. The dispatch window is 15 minutes, so a missed attempt may expire before maintenance runs. No extra polling is started. The bot sends only a private result. Uncertain attempts stay unconfirmed and never trigger a LINE fallback.

Use Firestore TTL on telegramActivityDeliveries.expiresAt for cleanup after the dispatch window plus 48 hours. TTL does not implement authorization, deduplication or the sending deadline. Keep both Telegram collections and accountChatLinks inaccessible to client writes and reads.
