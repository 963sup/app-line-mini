# platform

[領域索引](../../../docs/domain/README.md) · [架構](../ARCHITECTURE.md) · [區域規則](AGENTS.md)

## 私人偏好

[模型](../../../docs/domain/preference.model.md) · [不變量與驗收](../../../docs/domain/preference.invariants.md)

## Adapter entry points

- [Maintenance requests](adapters/inbound/http/http-maintenance.server.ts) verify credentials first, then start named jobs. Rejection obtains no database connection.
