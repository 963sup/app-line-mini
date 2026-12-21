# operations

[領域索引](../../../docs/domain/README.md) · [架構](../ARCHITECTURE.md) · [區域規則](AGENTS.md)

## 資源投入與帳務

[模型](../../../docs/domain/resource.model.md) · [不變量與驗收](../../../docs/domain/resource.invariants.md)

## 出勤與工時

[模型](../../../docs/domain/workforce.model.md) · [不變量與驗收](../../../docs/domain/workforce.invariants.md)

## Workforce adapters

The [private LINE menu](../communication/adapters/inbound/line/line-command-help.adapter.ts) opens attendance routes. [Calendar integration](adapters/outbound/integrations/integrations-taiwan-calendar.server.ts) maps provider results for the scheduling use case.

- [Personal notifications](adapters/outbound/messaging/messaging-private-activity.server.ts) map an authorized attendance binding to the LINE push or Telegram attempt. See [source handler](application/workforce-private-activity.handler.ts) for recipient and replay conditions.
