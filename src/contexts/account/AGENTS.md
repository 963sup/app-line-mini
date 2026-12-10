# Account 開發指引

先讀[章程](CONTEXT.md)與[詞彙](language.md)。涉及狀態或資料歸屬，核對[模型](model.md)及[集合清冊](firestore-collections.json)；修改操作前，依[契約與驗收](ports.md)追到對應入口、出站依賴與反例。

- 變更組織結構前查同一帳戶的版本、直接 Owner 與成員交集。用最後一位 Owner 的並發異動驗收。
- 調整憑證交換時追到 LINE 驗證與 Firebase 發證兩端，測試同一人跨入口以及對應衝突。個人資料讀取另查實際觀看者。
