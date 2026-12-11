# Contract 領域模型

## 已交付的合約聚合

Contract 是一份約定的根；Item 有合約內身分，不能脫離基準獨立登錄。Baseline 是含兩個不同當事人、條款、標的與證據引用的不可變版本。[Evidence](domain/contract/evidence.ts) 以 fileId 與 revisionId 定位。每項標的總價使用最小貨幣單位整數，數量是受格式限制的正十進位數。交付及驗收條件文字可獨立留空；正式入口將省略或僅空白的值正規化為空字串，保持原有基準、回讀及收據形狀。首次登錄建立 active 基準與第一版。修訂檢查 expectedVersion、追加至少一個新標的，按固定證據配對去重，保留先前版本。[建立](domain/contract/contract.ts) · [標的驗證](domain/contract/contract-item.ts) · [修訂](domain/contract/baseline.ts)

寫入交易核對同庫證據已存在，保存基準、版本與重送結果。相同意圖重讀原結果，同識別更換內容回 conflict。Issue Trace 在同庫將 Item 與 Issue 配對，可連結／解除；重送不產生第二條關係，查閱時重新解析有權看的來源。建立 File 及登錄 Contract 是兩個有各自所有者的操作。[寫入用例](application/commands/contract/write-contract.ts) · [紀錄 Adapter](../../infrastructure/persistence/contract/firestore/contract-records.server.ts)

## 履約生命週期目標

現有基準 state 型別只有 active。部分驗收、更正、完成、終止及其可能產生的領域事件須等驗收資格、數量規則及歷史證據確定。Issue 關閉可作追溯，不能據此寫入履約結果。[標的規格](domain/contract/contract-item.md)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

**履約權責。** Repository 操作資格治理來源庫與證據；Contract 以當事人、適用基準及具名驗收、更正、終止資格判定履約。待確認業務代表及部分驗收規則後才開放這些命令。[0009](../../../docs/decisions/README.md#decision-0009)

**分組依據。** Evidence 是本域對 Repository 版本的引用值；Item 是有身分的標的，獨立於前端排列。登錄與追加基準共用標的驗證，產生可重讀的不可變基準。Issue Trace 增刪只改標的與來源工作的配對，不產生新基準版次。Evidence 與 Baseline 的程式實作隨合約聚合放在同一模組。[固定證據](domain/contract/evidence.ts) · [追溯交易驗收](tests/integration/issue-trace/manage-issue-traces.test.ts)

**模組歸位。** [合約登錄](domain/contract/contract.ts)、[基準追加](domain/contract/baseline.ts)、[標的](domain/contract/contract-item.ts)及[證據值](domain/contract/evidence.ts)共同構成合約基準模組。Issue Trace 是獨立的關係操作，依合約與來源 Issue 的真實狀態判斷。

Contract Evidence 是履約基準引用的固定證據。Finance 收據與 Knowledge 主張證據可分別引用同一個 Content File Revision，各用途的核對及決策由其來源用例處理。
