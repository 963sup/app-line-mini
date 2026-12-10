# Explore 開發指引

先讀[章程](CONTEXT.md)與[詞彙](language.md)。涉及狀態或資料歸屬，核對[模型](model.md)及[集合清冊](firestore-collections.json)；修改操作前，依[契約與驗收](ports.md)追到對應入口、出站依賴與反例。

- 來源查詢須帶實際觀看者；測試跨 Owner 同名結果、指定 Scope 與撤權後重新搜尋。
- 維持搜尋與瀏覽各自的上限。新增索引前，先舉證同步查詢的限制及來源失效處理。
