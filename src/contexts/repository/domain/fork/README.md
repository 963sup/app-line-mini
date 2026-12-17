# repository / fork · 資源分叉 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[manage-version-control.ts](../../application/commands/version-control/manage-version-control.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

來源 R1 指向 C1 （核對來源與初始分支）→ 新識別 R2 初始指向 C1；新識別 R2 初始指向 C1 （獨立更新 R2）→ R2 指向 C2，R1 仍指向 C1；新識別 R2 初始指向 C1 （讀取或複製）→ 呼叫端另行驗權；譜系只表示來源。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [fork.ts](fork.ts) · [相關測試](../../tests/integration/version-control/version-control.test.ts)

## 施工順序

## 待核對

- [ ] 核對分叉來源與新資源身分，附操作與測試路徑。
