# Webhook entry points

- **MUST** Register [LINE](line/route.ts) and [Telegram](telegram/route.ts) explicitly in [Vite](../../../vite.config.ts). Keep POST URLs stable and include both in the [API inventory](../routes/api/README.md).
- **MUST** Pass the original request to the named Bootstrap operation. Verify LINE signatures over the original bytes and Telegram secrets before parsing. Preserve channel identity and replay evidence under the [channel rules](../../contexts/communication/AGENTS.md#channel-adapters).
- **MUST NOT** Grant access, choose recipients or perform direct storage or SDK calls in a receiver.
