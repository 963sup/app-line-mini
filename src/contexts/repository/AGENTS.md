# Repository

依[章程](CONTEXT.md)確認所有權與交付範圍，[通用語言](language.md)定義術語。跨域共同不變量見[跨域規則](../AGENTS.md)。

## 不變量

- **MUST** `Repository` 必須由 `User` 或 `Organization` 擁有。
- **MUST** `Issue`、`Discussion`、`Wiki` 必須隸屬於 `Repository`。
- **MUST** 流水編號在 Repository 與資源路徑的命名空間內唯一，且已核發編號不得重用。
- **MUST** `Label`、`Milestone` 由 Repository 統一管理，但各資源依自身規則使用。
- **MUST** `Reference` 統一管理 Repository 內的資源引用與定位。
- **MUST NOT** 因 Repository 更名或所有權移轉改變既有資源識別碼。
- **MUST** 所有資源存取權限統一由 `iam` 評估。

- **SHOULD** 以穩定識別組合成 Reference 值物件。

- **MUST** Repository 僅有一個 Owner。Contract、Document 與 Issue 各自有唯一的來源 Repository。Contract 由 [Contract 上下文](../contract/AGENTS.md)維護約定與履約，Repository 提供其來源歸屬與存取決策所需的事實。
- **MUST** 預設以同庫約束證據引用及履約追溯，使用伺服器解析的實際 Repository 驗證。Project 收錄、跨庫 Sub-issue 與跨庫阻擋依[跨庫契約](../../../docs/architecture/resource-model.md#repository-邊界與關係契約)處理。
- **MUST** 移轉 Repository 時保留容器及來源資源的穩定 ID，重新評估授權與同所有者的 Project 導覽連結。刪除或清理前須檢查仍受保留義務保護的證據及合約。
- **MUST** 修改或新增 Issue 功能時，套用 [Issue 規則](domain/issue/AGENTS.md)。修改文件與證據時套用 [Document 規則](domain/document/AGENTS.md)。

- **MUST** 設計或修改 Repository 自動化時，套用 [Actions 規則](domain/actions/AGENTS.md)。

## 驗收

待驗收：在各資源命名空間並行建立時，已發布的定位唯一且可重讀；移轉庫之後，原有資源仍可用同一識別碼定位。

- **MUST** 封存保留授權讀取及歷史，於持久化邊界阻擋來源內容寫入。封存、解除封存及可獨立執行的治理操作依[生命週期契約](../../../docs/architecture/resource-lifecycle.md#repository-封存)。
