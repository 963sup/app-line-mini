# Contract

Contract 維護當事人、權利義務、履約標的與生效基準。Repository 提供來源歸屬與授權，File Revision 提供可定位的證據。Contract Item 隨 Contract 聚合提交。Issue 的工作狀態供追溯，履約結果由 Contract 依適用基準確認。

操作契約見[登錄已生效合約](application/commands/contract/write-contract.ts)與[讀取合約](application/queries/contract/read-contracts.ts)。

生效修訂、終止與履約驗收各有獨立規則，交付進度見 [Repository 資源基準](../../../tests/integration/resource-lifecycle.test.ts)。本上下文術語見 [通用語言](language.md)。

履約標的可從合約詳情依同庫 Issue 編號建立、讀取及解除工作追溯。收錄使用穩定 Issue ID，顯示目前來源資料。[實作](application/commands/issue-trace/manage-issue-traces.ts)

[合約辨識入口](../../routes/_mini-app/tools/recognition/route.tsx)讓操作者核對擷取的合約內容與履約標的，將原始檔保存為所選 Repository 的 File Revision，再以該版本為證據登錄已生效合約。[空儲存庫登錄與原檔下載驗收](../../../tests/browser/external-tools.spec.ts)

### 生效基準與修訂

Contract 擁有標的、基準、證據引用及 Issue Trace。每次登錄或修訂都要求至少一項符合既有數量、價金與驗收條件的新增標的；拒絕時保留歷史。[交易回歸](tests/integration/contract/write-contract.test.ts)。修訂追加標的，依檔案及版本對證據去重。登錄與修訂保留各自原有的標的 ID 配置。[領域實作](domain/contract/contract.ts) · [相關構件](domain/baseline/baseline.ts) · [交易與驗收索引](../../../docs/archive/domain-modules.md)

Contract 維護當事人、基準、驗收條件與結果；平台 Owner 與履約當事人分別判定。File Revision 可以支援多份同庫合約。登錄時一併提交首個基準、全部標的與固定版本證據。部分驗收及更正在同一合約一致性邊界檢查有效量，完成前重檢全部適用標的與合約級條件。終止及來源 Issue 關閉都保留既有驗收；回應遺失以操作者、資源、操作 ID 與正規化輸入對帳。[標的與並行驗收](domain/contract-item/README.md)
