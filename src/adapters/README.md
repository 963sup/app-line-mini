# Adapters

<a id="依誰發起操作分流"></a>

## Routing by operation initiator

Routes receive requests and Bootstrap injects dependencies. The diagram shows target call direction for business operations. Platform SDKs, native transactions, and current persistence remain encapsulated by [Infrastructure](../infrastructure/README.md).

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Channel["LINE or Telegram"] --> In["in · verification and conversion"]
    In --> Intent["Inbound Port · named intent"]
    Intent --> UseCase["Source use case"]
    UseCase --> Need["Outbound Port · required capability"]
    Need --> Store["out/persistence · data mapping"]
    Need --> Provider["out/integrations · protocol conversion"]
    Need --> Delivery["out/messaging · reliable delivery"]
```

<a id="已接線的入口"></a>

## Wired entry points

- [HTTP Principal](in/http/http-principal.server.ts) and [LINE Principal](in/line/line-principal.server.ts) verify request source and identity evidence. [LINE login](in/line/line-login.server.ts) and [Conversation registration](in/line/line-registration.server.ts) handle protocols; IAM decides recommended registration, binding, and consent versions.
- [Maintenance requests](in/http/http-maintenance.server.ts) verify credentials first, then start named jobs. Rejection obtains no database connection.
- [Personal notifications](out/messaging/line/messaging-line-private-activity.server.ts) encode/decode receipts and push content. See [source handler](../contexts/collaboration/application/repository-private-activity.handler.ts) for recipient and replay conditions.
- [LINE receiver](in/line/line-receive.server.ts) uses raw-body signature verification and job selection injected by [composition root](../bootstrap/operations/line-messaging/line-messaging-receive.server.ts). Record Bot departures before accepting work. Mention filtering applies to [group commands](in/line/line-group-events.adapter.ts); [conversation source](in/line/line-conversation-event.adapter.ts) uses verified original events. IAM.Account maintains binding facts; resource sources determine authorization.
- [Issue closure notifications](out/messaging/line/messaging-line-issue-closure.server.ts) convert Repository-approved targets into bilingual messages and redelivery identities. [Delivery jobs](out/messaging/line/messaging-line-delivery.server.ts) acquire leases, recheck source, fix the request, then send through [LINE transport](../infrastructure/integrations/line/messaging/delivery/line-push.server.ts) and update state using receipts.
- [Telegram inbound](in/telegram/telegram-webhook.server.ts) verifies secret and private-chat identity. [Reply](out/messaging/telegram/messaging-telegram-ping.server.ts) first obtains Bot-scoped deduplication receipt, then sends pong. This health check establishes no business permissions.

Migrate named operations individually. Verify source contracts, production consumers, and failure cases first, then rewire, remove old implementations, and update dependency checks together. Platform SDK and native transaction authority do not transfer automatically with directories.
