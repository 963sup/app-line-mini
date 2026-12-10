# Contract Item 領域規則

- **Responsibility**　履約標的與驗收條件。
- **Ownership**　Contract Item 模型、有效數量與合約內識別。
- **Boundary**　標的一致性隨 Contract 聚合提交，Issue 只提供追溯。
- **Dependencies**　繼承 Contract 與 Context 的 Domain 依賴限制。
- **Public API**　`contract-item.ts` 的模型及驗證，外部經 Contract 公開面。
- **Placement**　純領域模型留在此模組，I/O 與交易執行由 Application Port 及 Adapter 承接。
- **Naming**　Contract Item、數量、單位與驗收。
- **Runtime**　共享純業務程式。
- **Verification**　依 Context 父層命令執行 `src/contexts/contract/tests/integration/contract/write-contract.test.ts`，新增履約驗收能力時再驗證下方數量與並行條件。

- **MUST** Contract Item 只屬於一份 Contract，在合約內有穩定識別。它定義履約標的、數量與單位、價金與貨幣，以及交付和驗收條件。換算與部分驗收採合約約定。
- **MUST** 履約標的與 Issue 以多對多追溯連結。每組識別至多一條有效關係。兩端須屬同一 Repository，建立時驗證合約端寫入權及來源 Issue 讀取權。解除時保留兩端及已核定證據。
- **MUST** 驗收由具驗收權限的操作者依有效條款判定，記錄時間、數量、單位、結果及證據版本。修正使用後續紀錄，保留原判定。數量上限須在寫入當下保護並測試並行驗收。
- **MUST** 驗收涵蓋一項標的由多個 Issues 追蹤、同一 Issue 支援多項標的、工作已關閉但驗收未通過，以及 Issue 重開後原驗收仍可追溯。
