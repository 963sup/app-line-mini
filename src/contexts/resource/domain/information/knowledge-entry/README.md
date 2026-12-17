# Resource.Information / knowledge-entry · 知識條目 · README

[章程](../../../CONTEXT.md) · [領域模型](../model.md) · [操作與驗收](../../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[manage-knowledge-entry.ts](../../../application/commands/information/manage-knowledge-entry.ts)、[knowledge-entry-store.ts](../../../application/ports/out/information/knowledge-entry-store.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../../ports.md) · [模型](../model.md) · [流程](../../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

草稿 （略過驗證直接發布）→ 拒絕；草稿 （同庫固定證據有效）→ 已驗證；已驗證 （發布）→ 公開結果不披露內部決策；公開結果不披露內部決策 （撤回或證據失效）→ 一般讀者無法取得受保護正文。

[章程：適用對象與交付階段](../../../CONTEXT.md) · [責任邊界](#architecture) · [knowledge-entry.ts](../knowledge-entry.ts) · [相關測試](../../../../../../tests/integration/context-activation.test.ts)

[用例驗收](../../../tests/application/information/information.test.ts)檢查管理者與一般讀者在四種狀態下的證據讀取次數及結果。
