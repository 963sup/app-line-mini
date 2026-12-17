# repository / tags · 版本標記 · README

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

標記指向 C1 （分支推進至 C2）→ 標記仍指向 C1；標記指向 C1 （建立同名標記）→ conflict；標記指向 C1 （刪除時 expectedCommitId 為 C2 等不符值）→ 拒絕，保留指向 C1 的標記。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [manage-version-control.ts](../../application/commands/version-control/manage-version-control.ts) · [相關測試](../../tests/integration/version-control/version-control.test.ts)

## 施工順序

## 待核對

- [ ] 核對標記所引用的版本，附操作與測試路徑。
