# Contract Item 領域契約

- Contract Item 只屬於一份 Contract，在合約內有穩定識別。它定義履約標的、數量與單位、價金與貨幣，以及交付和驗收條件。換算與部分驗收採合約約定。
- 履約標的與 Issue 以多對多追溯連結。每組識別至多一條有效關係。兩端須屬同一 Repository，建立時驗證合約端寫入權及來源 Issue 讀取權。解除時保留兩端及已核定證據。

## 待交付的履約驗收

- 驗收由具驗收權限的操作者依有效條款判定，記錄時間、數量、單位、結果及證據版本。修正使用後續紀錄，保留原判定。數量上限須在寫入當下保護並測試並行驗收。
- 驗收涵蓋一項標的由多個 Issues 追蹤、同一 Issue 支援多項標的、工作已關閉但驗收未通過，以及 Issue 重開後原驗收仍可追溯。

現行測試涵蓋[登錄及修訂](../../tests/integration/contract/write-contract.test.ts)與[追溯關係](../../tests/integration/issue-trace/manage-issue-traces.test.ts)。上列履約結果需另有命令與並行驗收。
