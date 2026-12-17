# repository / branches · 分支 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[manage-version-control.ts](../../application/commands/version-control/manage-version-control.ts)、[store.ts](../../application/ports/out/version-control/store.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

main 與 review 同指 C1 （main 快轉至後代 C2）→ main 指 C2；review 仍指 C1；main 指 C2；review 仍指 C1 （再以 C1 為 main 的預期 HEAD）→ 拒絕；無新分支值，快照不變。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [push.ts](../push/push.ts) · [相關測試](../../tests/integration/version-control/version-control.test.ts)

## 施工順序

## 待核對

- [ ] 核對分支移動前後指向的提交，附操作與測試路徑。
