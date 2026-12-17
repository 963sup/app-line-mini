# Relationship / Membership · 成員資格 · README

[章程](../../../../iam/CONTEXT.md) · [領域模型](../../../../iam/model.md) · [操作與驗收](../../../../iam/ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[commands/membership/change-team-membership.ts](../../../../iam/application/commands/membership/change-team-membership.ts)、[ports/out/membership/change-team-membership.ts](../../../../iam/application/ports/out/membership/change-team-membership.ts)。

<a id="spec"></a>

## 驗收規格

<a id="spec-驗收案例"></a>

### 驗收案例

區分委派操作與名冊寫入。

[操作與資格](../../../../iam/ports.md) · [模型](../../../../iam/model.md) · [流程](../../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

grant：成員與團隊同屬帳戶名冊？ （否：成員不在名冊或團隊屬其他帳戶）→ 不更新；grant：成員與團隊同屬帳戶名冊？ （是）→ 交易版本仍有效？；交易版本仍有效？ （否，舊版本競爭）→ 不更新；交易版本仍有效？ （是，重複授予）→ 只保留一份成員。

[章程：適用對象與交付階段](../../../../iam/CONTEXT.md) · [責任邊界](#architecture) · [team-membership.ts](../membership.ts) · [相關測試](../../../../../../tests/integration/team-membership.test.ts)

## 施工順序

## 待核對

- [ ] 區分委派操作與名冊寫入，附操作與測試路徑。
