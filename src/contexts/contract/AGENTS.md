# Contract 開發指引

先讀[章程](CONTEXT.md)與[詞彙](language.md)。涉及狀態或資料歸屬，核對[模型](model.md)及[集合清冊](firestore-collections.json)；修改操作前，依[契約與驗收](ports.md)追到對應入口、出站依賴與反例。

- 登錄與修訂須測固定證據版本、同一 requestId 換內容、兩人同時追加同一版。
- 變更追溯時驗同庫、標的與工作兩端，關閉來源 Issue 後重讀歷史基準。
