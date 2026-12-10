# Finance

**設計候選 · 支援子域「費用核銷與結算」。** 讓支出人提出可追溯的金額與費用，讓有責任的審核人判定是否核准，並在未來能核對實際結算。目標所有權為正式費用申請、核銷決定、核准金額與其後結算證明。提交人、核銷人與（未來的）結算記錄人採獨立資格。

## 現行能力與證據

Interaction 接受明示 `報帳` 標記，驗證 TWD、USD、JPY 與正數小數規則，在確認後顯示成 Tools 費用條目。這次確認承認對話意圖，沒有財務審核、正式結算或金流保證。原始收據版次可參考 Repository File，Contract 自己維護權利義務和履約認定。[標記解析](../interaction/domain/conversation/conversation-item.ts) · [格式測試](../interaction/tests/domain/conversation/conversation-item.test.ts) · [現行查閱](../../app/features/interaction/conversation/conversation-tools.tsx) · [能力對照](../../../docs/design/groupscribe-capability-extraction.md#能力逐項判定)

## 邊界與交付

Repository／Account 提供受治理範圍與身分，IAM 裁定讀寫。Content 或現行 Repository File 提供固定版次的收據。Conversation 可以提供受授權的引用，Chat 中的金額是建案提示。Contract 的應付義務及履約與 Finance 的核准或實際結算各自成立，Project 只可收錄關係。Analytics 可消費獲准的財務摘要，核銷口徑本身仍以 Finance 為權威。[Context Map](../domain-map.md#候選協作)

**啟動條件。** 核銷責任人、成本歸屬、幣別、相斥角色、收據保存義務及異常處置經產品及責任人確認。第一個切片為一個 Repository、一筆費用、一份可重讀的收據版本、一次人工核准或拒絕，查核每幣別核准小計。允許使用現行 File 契約，無須等待 Content 實作。

**獨立驗收。** 提交與核銷各自授權，提交人無法核准自己的申請。核准金額可按原幣重算並重讀。兩次核准只保留一次，撤權後明細、收據及小計均不洩漏。收據缺失或失效時不得新核准。匯率換算、多方分攤、發票稅務、實際付款、對帳、匯出及總帳暫緩。保存年限、撤銷已核銷紀錄與結算證明格式待決。

**拆分決定。** 候選採單一費用申請與其核銷決定；結算另有實際付款證明和責任人，暫緩建模。群聊報帳列的所有權仍屬 Interaction。[0003](../../../docs/decisions/README.md#decision-0003)

**能力與事實邊界。** 候選 Finance 區分支出申請、核銷與結算。群聊報帳條目仍是 Interaction 投影，合約履約與外部支付證明在各自來源成立。 [領域模組](../domain-map.md#domain-module-邊界審查) · [本域模型](model.md)
