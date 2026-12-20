# collaboration

[領域索引](../../../docs/domain/README.md) · [架構](../ARCHITECTURE.md) · [區域規則](AGENTS.md)

## 儲存庫與協作

[模型](../../../docs/domain/repository.model.md) · [不變量與驗收](../../../docs/domain/repository.invariants.md)

## 專案與收錄

[模型](../../../docs/domain/project.model.md) · [不變量與驗收](../../../docs/domain/project.invariants.md)

## 程式片段

[模型](../../../docs/domain/gist.model.md) · [不變量與驗收](../../../docs/domain/gist.invariants.md)

## Adapter entry points

- [Personal notifications](adapters/outbound/messaging/line/messaging-line-private-activity.server.ts) encode/decode receipts and push content. See [source handler](application/repository-private-activity.handler.ts) for recipient and replay conditions.
- [Issue closure notifications](adapters/outbound/messaging/line/messaging-line-issue-closure.server.ts) convert Repository-approved targets into bilingual messages and redelivery identities.
