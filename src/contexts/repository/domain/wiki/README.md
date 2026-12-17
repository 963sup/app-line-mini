# repository / wiki · Wiki 版次 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[read-wiki.ts](../../application/ports/out/wiki/read-wiki.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

同一路徑由 v1 更新至 v2 （指定 v1）→ 依讀權取回 v1；同一路徑由 v1 更新至 v2 （未指定版次）→ 依讀權取回目前 v2；同一路徑由 v1 更新至 v2 （封存後）→ 仍按讀權查歷史，拒絕新寫入。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [read-wiki.ts](../../application/queries/wiki/read-wiki.ts) · [相關測試](../../tests/integration/wiki/revise-wiki.test.ts)

## 施工順序

## 待核對

- [ ] 更新頁面後回查舊版，附操作與測試路徑。
