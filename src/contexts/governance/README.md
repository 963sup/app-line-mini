# governance

[架構](../ARCHITECTURE.md) · [區域規則](AGENTS.md)

[ADR-0010](../../../docs/architecture/adr/0010-governance-authority.md)

[Notification](../../../docs/domain/notification.invariants.md#rules)

[ADR-0008](../../../docs/architecture/adr/0008-verification-obligations.md)

## 身分、資格與邀請

[模型](../../../docs/domain/iam.model.md) · [不變量與驗收](../../../docs/domain/iam.invariants.md)

## 帳戶、團隊與名冊

[模型](../../../docs/domain/organization.model.md) · [不變量與驗收](../../../docs/domain/organization.invariants.md)

## Adapter entry points

- [HTTP Principal](adapters/inbound/http/http-principal.server.ts) and [LINE Principal](adapters/inbound/line/line-principal.server.ts) verify request source and identity evidence. [LINE login](adapters/inbound/http/iam/identity/line-login.http.server.ts) and [Conversation registration](adapters/inbound/line/line-registration.server.ts) handle protocols; IAM decides recommended registration, binding, and consent versions.
