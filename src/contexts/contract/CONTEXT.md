# Contract

核心子域「合約與履約治理」。現行權威涵蓋登錄、修訂、固定證據與工作追溯。部分驗收、更正、完成及終止屬目標，啟動前須核定驗收者權限、有效數量與保存義務。 [模型](model.md) · [操作與驗收](ports.md) · [子域與跨域關係](../domain-map.md)

Contract 維護當事人、權利義務、履約標的與生效基準。Repository 提供來源歸屬與授權，File Revision 提供可定位的證據。Contract Item 隨 Contract 聚合提交。Issue 的工作狀態供追溯，未來的履約結果須由 Contract 依適用基準確認。

操作契約見[登錄已生效合約](application/commands/contract/write-contract.ts)與[讀取合約](application/queries/contract/read-contracts.ts)。

已接線的登錄、修訂與追溯見 [Contract 操作與測試](ports.md)。本上下文術語見 [通用語言](language.md)。

履約標的可從合約詳情依同庫 Issue 編號建立、讀取及解除工作追溯。收錄使用穩定 Issue ID，顯示目前來源資料。[實作](application/commands/issue-trace/manage-issue-traces.ts)

[合約辨識入口](../../app/routes/_mini-app/tools/recognition/route.tsx)讓操作者核對擷取的合約內容與履約標的，將原始檔保存為所選 Repository 的 File Revision，再以該版本為證據登錄已生效合約。[空儲存庫登錄與原檔下載驗收](../../../tests/browser/external-tools.spec.ts)

### 生效基準與修訂

Contract 擁有標的、基準、證據引用及 Issue Trace。每次登錄或修訂都要求至少一項符合既有數量、價金與貨幣規則的新增標的。交付日期／條件及驗收條件依原始約定選填；未記載以空字串保存，不推論已履約、已驗收或無交付義務。登錄、辨識登錄與修訂使用相同規則；拒絕時保留歷史。[交易回歸](tests/integration/contract/write-contract.test.ts)。修訂追加標的，依檔案及版本對證據去重。登錄與修訂保留各自原有的標的 ID 配置。[領域實作](domain/contract/contract.ts) · [相關構件](domain/contract/baseline.ts) · [交易與驗收](ports.md)

平台 Owner 與履約當事人分別判定。File Revision 可以支援多份同庫合約。登錄時一併提交首個基準、全部標的與固定版本證據。目標規格要求部分驗收及更正在同一合約一致性邊界檢查有效量，完成前重檢全部適用標的與合約級條件。目標中的終止及來源 Issue 關閉均須保留既有驗收。現行登錄、修訂回應遺失時依請求指紋對帳。[標的與並行驗收](domain/contract/contract-item.md)

**模組決策。** contract、contract-item、baseline、evidence 是同一合約寫入模型的分組；另保留「履約工作追溯」用例。履約完成、終止與更正的決定者仍待權責方核定。

**能力與事實邊界。** 已生效合約保存當事人所約定的標的及固定證據，維持版本歷史與工作追溯。Repository 提供同庫的原始檔案版次與 Issue 狀態。履約驗收與終止的權責依既有待決決策。 [領域模組](../domain-map.md#domain-module-邊界審查) · [本域模型](model.md)

## 擴展與生效條件

履約完成、部分驗收、更正與終止尚未核定。須定義具資格的當事人代表、合約基準、有效數量、證據、終止條件與保存義務。Repository 讀寫或關閉 Issue 不等同正式履約驗收。
