# Contract 領域規則

- **MUST** Contract 有唯一的來源 Repository，維護當事人、權利義務、商務條件、合約生效基準及履約結果。履約當事人和平台 Owner 或協作者各有自己的身分與權限。
- **MUST** Contract 與同一 Repository 的 Document 採多對多版本引用。確認或生效前須能定位證據，生效前須有至少一項可驗收的 Contract Item。有效條款的變更以明確的生效修訂保留舊基準。
- **MUST** Contract 作為履約聚合根，控制生效與合約完成條件。先將 Contract Item 留在合約聚合，按 [Contract Item 規則](domain/contract-item/AGENTS.md)維護。跨域讀取走來源公開契約。
- **MUST** 合約完成要檢查適用標的的驗收及合約級條件。Issue 工作進度用於追蹤，履約結果須由具權限的操作者依生效基準確認。
- **MUST** 保留生效修訂、已核定驗收及相關證據。刪除與撤權分別處理。驗收涵蓋同一證據支援多份合約、修訂後可回溯舊基準及部分履約無法直接完成合約。

## 正式登錄

- **MUST** 正式登錄已生效合約時，將首個生效基準、全部履約標的與固定證據引用原子提交。

## 提交驗收

- **MUST** 部分驗收與更正須在同一 Contract 一致性邊界更新有效量並驗證允收範圍。完成合約前在該邊界重檢有效標的與合約級條件。
- **MUST** 終止後保留既有紀錄。回應遺失時以原操作者、資源範圍、操作 ID 與正規化輸入對帳。具體反例依[通用驗收規格](../../../docs/architecture/resource-model-acceptance.md)。

Repository 相關資源的交付狀態與新增能力驗收見[Repository 資源基準](../../../docs/architecture/repository-resource-baseline.md)。
