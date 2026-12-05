# Contract

Contract 維護當事人、權利義務、履約標的與生效基準。Repository 提供來源歸屬與授權，Document Revision 提供可定位的證據。Contract Item 隨 Contract 聚合提交。Issue 的工作狀態供追溯，履約結果由 Contract 依適用基準確認。

| 操作 | 前置條件 | 一致性邊界 | 驗收 |
|---|---|---|---|
| [登錄已生效合約](../../../docs/features/contract.write-contract.md) | 來源庫有效 Owner、同庫可讀證據、至少一項可驗收標的 | 基準、證據引用與一項或多項履約標的一次保存。提交時重檢來源狀態與所有權版本。 | [寫入測試](tests/application/write-contract.test.ts) |
| [讀取合約](../../../docs/features/contract.read-contracts.md) | 來源 Repository 讀取權 | 由庫內查詢回傳清單或具名合約的生效基準版本。 | [讀取測試](tests/application/read-contracts.test.ts) |

生效修訂、終止與履約驗收各有獨立規則，交付進度見 [Repository 資源基準](../../../docs/architecture/repository-resource-baseline.md)。本上下文術語見 [通用語言](language.md)。

履約標的可從合約詳情依同庫 Issue 編號建立、讀取及解除工作追溯。收錄使用穩定 Issue ID，顯示目前來源資料。[操作契約](../../../docs/features/contract.manage-issue-traces.md)
