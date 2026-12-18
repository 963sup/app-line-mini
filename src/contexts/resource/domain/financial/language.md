# Finance 統一語言

| 詞彙 | 語意 |
| --- | --- |
| 費用草稿 Expense Draft | 個人填寫或群聊確認的申報內容。可保留原始十進位字串，尚未進入審核。 |
| 費用申報 Expense Claim | 組織成員送交獨立審核的原幣金額與固定收據。個人申報另指定承擔組織。 |
| 最小貨幣單位 Minor Unit | 申報金額的安全整數表示。TWD、USD 每元 100 單位，JPY 每圓 1 單位。 |
| 可審核 canReview | 當前觀看者可審核這筆可讀的待核銷申報。已核准或拒絕的案件不可再審。 |
| 核准 Approval | 獨立 Owner 對原申報金額與收據版次作成的核銷決定。 |
| 結算 Settlement | 實際支付或抵銷的核對，需獨立證明。 |
| Budget | 指定承擔範圍的 Points 授權容量，不是積分餘額。 |
| Budget Scope | 企業、組織與儲存庫構成的資源路徑。 |
| Budget Identity | 資源路徑加上組織歸附及儲存庫所有權世代。相同路徑可以對應不同世代的預算。 |
| Allocation | 上層額度撥配至合法下層；不發行積分。 |
| Reclaim | 收回下層未消耗且未再撥配的額度。 |
| Disbursement | 指定承擔範圍與受益人的 Points 財務意圖；含請款、直接獎勵或簽退審核。 |
| Consumption | 已確認 Points 發放對原預算的消耗，沖銷依原意圖恢復。 |
| Reconciliation | 授權核對 Finance 原交易引用與 Points 來源回執，不代表現金結算。 |

Checkout Review，已完成場次的待審紀錄 → 核定前尚無給付數量；Checkout Rate，儲存庫預算選用費率 （每個完整分鐘區間）→ 建案時固定費率快照及建議點數 Checkout Estimate；建案時固定費率快照及建議點數 Checkout Estimate → 核定數量與實際入帳各自獨立。

[模型與狀態](model.md)
