# account / enterprise · 企業治理 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[commands/enterprise/review-trial.ts](../../application/commands/enterprise/review-trial.ts)、[ports/in/enterprise/review-trial.ts](../../application/ports/in/enterprise/review-trial.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

A 歸附 E；B 保持獨立 （解除 A 歸附 E；B 保持獨立 的歸附）→ 按歸附世代核對，只更新 A 的歸附與連結；按歸附世代核對，只更新 A 的歸附與連結 （重查 A 歸附 E；B 保持獨立）→ A 保有治理權，未轉交 E；按歸附世代核對，只更新 A 的歸附與連結 （重查 按歸附世代核對，只更新 A 的歸附與連結）→ B 不受影響，仍獨立。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [organization.ts](../organization/organization.ts) · [相關測試](../../../../../tests/integration/team-membership.test.ts)

## 施工順序

## 待核對

- [ ] 核對企業與所屬組織的管理範圍，附操作與測試路徑。
