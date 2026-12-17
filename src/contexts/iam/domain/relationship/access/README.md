# Relationship / Access · 存取評估 · README

[章程](../../../../iam/CONTEXT.md) · [領域模型](../../../../iam/model.md) · [操作與驗收](../../../../iam/ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[change-team-membership.ts](../../../../iam/application/commands/membership/change-team-membership.ts)、[invitations.ts](../../../../iam/application/ports/in/grant/invitations.ts)、[invitation-repositories.ts](../../../../iam/application/ports/out/grant/invitation-repositories.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../../../iam/ports.md) · [模型](../../../../iam/model.md) · [流程](../../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

移除私有庫直接讀取角色後重查；僅考慮團隊授權 → 有團隊授權可供重驗？；有團隊授權可供重驗？ （否）→ 拒絕讀取；有團隊授權可供重驗？ （是）→ 當前成員與團隊世代仍有效？；當前成員與團隊世代仍有效？ （否）→ 拒絕讀取；當前成員與團隊世代仍有效？ （是）→ 按團隊範圍讀取，不沿用失效指派。

[章程：適用對象與交付階段](../../../../iam/CONTEXT.md) · [責任邊界](#architecture) · [can-read-repository.ts](../permission.ts) · [相關測試](../../../../../../tests/integration/repository-named-access.test.ts)

## 施工順序

## 待核對

- [ ] 撤銷角色後重查同一操作，附操作與測試路徑。
