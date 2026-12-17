# repository / pull · 拉取變更 · README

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

建立 Pull Request：兩端 HEAD 相同？ （是）→ 拒絕建立；建立 Pull Request：兩端 HEAD 相同？ （否）→ 記下來源與目標 HEAD；記下來源與目標 HEAD → 合併時兩端仍吻合快照？；合併時兩端仍吻合快照？ （是）→ 繼續合併檢查；合併時兩端仍吻合快照？ （否，即使只有目標推進）→ 拒絕以舊快照推進目標。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [pull-request.ts](pull-request.ts) · [相關測試](../../tests/integration/version-control/version-control.test.ts)

## 施工順序

## 待核對

- [ ] 比對來源與目標版次差異，附操作與測試路徑。
