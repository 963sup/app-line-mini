# repository / push · 推送變更 · README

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

- 註（請求甲,請求乙）：C2、C3 都是 C1 的合法後代
- 請求甲 → 分支 HEAD：預期 C1，推進至 C2
- 分支 HEAD → 請求甲：成功，HEAD 為 C2
- 請求乙 → 分支 HEAD：預期 C1，推進至 C3
- 分支 HEAD → 請求乙：重驗失敗，HEAD 仍為 C2
- 註（請求甲,請求乙）：交換順序仍只接受第一筆有效推送

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [push.ts](push.ts) · [相關測試](../../tests/integration/version-control/version-control.test.ts)

## 施工順序

## 待核對

- [ ] 檢查基準版本過期時的處理，附操作與測試路徑。
