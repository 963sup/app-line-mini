# repository / commits · 版本提交 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[manage-version-control.ts](../../application/commands/version-control/manage-version-control.ts)、[manage-issue.ts](../../application/ports/in/issue/manage-issue.ts)、[store.ts](../../application/ports/out/version-control/store.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

同譜系：根 C1，父集合為空 → 子提交 C2 的第一父識別為 C1；子提交 C2 的第一父識別為 C1 （讀到 C1）→ 可追溯至根；子提交 C2 的第一父識別為 C1 （讀不到所指父節點）→ 斷鏈；不得視作根；子提交 C2 的第一父識別為 C1 （提交時指定自身或其他譜系為父）→ 建立失敗。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [commit.ts](commit.ts) · [相關測試](../../tests/integration/version-control/version-control.test.ts)

## 施工順序

## 待核對

- [ ] 檢查提交與父版本的關係，附操作與測試路徑。
