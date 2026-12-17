# project / project · 專案容器 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[create-project.ts](../../application/commands/project/create-project.ts)、[manage-project.ts](../../application/commands/project/manage-project.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

同名專案：Owner A 與 Owner B 各有編號 1 （分別查詢）→ 以 Owner＋編號區分甲乙；名稱不足以定位；建立時輸入純空白標題 → invalid，不呼叫持久化。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [create-project.ts](../../application/commands/project/create-project.ts) · [相關測試](../../../../../tests/integration/business-workspace.test.ts)

## 施工順序

## 待核對

- [ ] 檢查同名專案的所有者範圍，附操作與測試路徑。
