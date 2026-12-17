# account / organization · 組織歸附 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[manage-teams.ts](../../application/ports/out/team/manage-teams.ts)、[ownership.ts](../../application/services/ownership/ownership.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

歸附 E1 → 歸附 E1 : 直接改往 歸附 E2，即使兩端資格符合也 conflict；歸附 E1 → 獨立 : 成功解除並清空企業團隊連結；獨立 → 歸附 E2 : 按新版本申請，通過兩端權限核對才成立。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [enterprise-affiliation.ts](../../../relationship/domain/relationship/affiliation.ts) · [相關測試](../../../../../tests/integration/team-membership.test.ts)

## 施工順序

## 待核對

- [ ] 變更歸附時核對兩端權限，附操作與測試路徑。
