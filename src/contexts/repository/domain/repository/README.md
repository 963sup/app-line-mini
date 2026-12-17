# repository / repository · 庫與歸屬 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

[治理](governance.ts)、[授權變更](grants.ts)與[目錄揭露](directory.ts)只使用當前事實。見[create-repository.ts](../../application/commands/repository/create-repository.ts)、[manage-version-control.ts](../../application/commands/version-control/manage-version-control.ts)、[manage-issue.ts](../../application/ports/in/issue/manage-issue.ts)。

<a id="spec"></a>

## 驗收規格

<a id="spec-驗收案例"></a>

### 驗收案例

[授權目錄](grants.ts)以來源 Owner 及當前 Team 世代核對指派。組織設定保留授權順序，單庫名冊保留團隊順序。IAM 仍決定有效權限。[跨組織及重建同名團隊驗收](../../tests/domain/repository/repository.test.ts)

[管理用例](../../application/commands/repository/manage-repository.ts)區分 Owner 與 Maintain，依來源資格決定可執行的命令。移轉前後比對庫 ID 與直接指派。

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

移轉保留庫 ID，清除舊來源的團隊、直接角色與摘要讀權。依新來源分別重驗摘要與活動資格。只有原組織基礎權限者失去存取權。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [IAM 有效權限](../../../iam/domain/relationship/permission.ts) · [相關測試](../../tests/integration/repository/transfer-repository.test.ts)

[移除規則](repository.ts)先排除其他庫的版本及必須保留的歷史。Adapter 依規則逐項查一筆，找到第一個阻擋事實就停止。通過後還需由[用例](../../application/commands/repository/manage-repository.ts)檢查跨來源證據並準備解除引用。[歷史與保留項驗收](../../tests/domain/repository/repository.test.ts)
