# Messaging Infrastructure

[Current architecture · Integration events and reliable delivery](../../../docs/development/architecture.md#整合事件與可靠投遞)

<a id="repository-事件"></a>

## Repository events

[Dispatcher](event-bus/repository/event-bus-repository-event-bus.server.ts) creates pending deliveries by subscription name. Each page rereads pending work and source event in one transaction, commits subscription writes and next-page cursor, and deletes pending work on last page. Failure rolls back and retains work; diagnostics record only failure class and attempt identity. Immediate delivery allows at most eight pages per subscription; redelivery round-robins by document ID, at most forty records and forty pages total per round, still limited to eight pages per record.

<a id="line-外部派送"></a>

## External LINE delivery

- Source use case → Transaction storage: Write business facts and pending delivery together
- If: Commit succeeds
  - Delivery worker → Transaction storage: Claim committed job
  - Delivery worker → External platform: Send with valid lease
  - External platform → Delivery worker: Accepted, rejected, or outcome unconfirmed
  - Delivery worker → Transaction storage: Record outcome after checking claim version and lease
- Else: Rollback
  - Note (source use case, transaction storage): No new deliverable work

[Bootstrap](../../bootstrap/events/) composes subscriptions and workers. [Heartbeat](command-bus/command-bus-lease-heartbeat.server.ts) renews leases, [event delivery](event-bus/repository/) handles deduplication, acknowledgments, and redelivery, and [LINE](../integrations/line/README.md) owns transport. Source Context determines business completion and reconciles it separately from platform acceptance and unconfirmed outcomes.

`AGENTS.md` · [Reliable delivery design](../../../docs/design/collaboration/global-resource-views.md) · [Event redelivery verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/retry-repository-events.test.ts) · [Worker verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/worker.test.ts)
