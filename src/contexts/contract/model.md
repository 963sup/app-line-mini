# Contract 領域模型

## 已交付的合約聚合

Contract 是一份約定的根；Item 有合約內身分，不能脫離基準獨立登錄。Baseline 是含兩個不同當事人、條款、標的與證據引用的不可變版本。[Evidence](domain/evidence/evidence.ts) 以 fileId 與 revisionId 定位。單價使用最小貨幣單位整數，數量是受格式限制的正十進位數。首次登錄建立 active 基準與第一版。修訂檢查 expectedVersion、追加至少一個新標的，按固定證據配對去重，保留先前版本。[建立](domain/contract/contract.ts) · [標的驗證](domain/contract-item/contract-item.ts) · [修訂](domain/baseline/baseline.ts)

寫入交易核對同庫證據已存在，保存基準、版本與重送結果。相同意圖重讀原結果，同識別更換內容回 conflict。Issue Trace 在同庫將 Item 與 Issue 配對，可連結／解除；重送不產生第二條關係，查閱時重新解析有權看的來源。建立 File 及登錄 Contract 是兩個有各自所有者的操作。[寫入用例](application/commands/contract/write-contract.ts) · [紀錄 Adapter](../../infrastructure/persistence/contract/firestore/contract-records.server.ts)

## 履約生命週期目標

現有基準 state 型別只有 active。部分驗收、更正、完成、終止及其可能產生的領域事件須等驗收資格、數量規則及歷史證據確定。Issue 關閉可作追溯，不能據此寫入履約結果。[標的規格](domain/contract-item/README.md)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)
