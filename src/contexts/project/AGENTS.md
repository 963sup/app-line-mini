# Project 開發指引

先讀[章程](CONTEXT.md)與[詞彙](language.md)。涉及狀態或資料歸屬，核對[模型](model.md)及[集合清冊](firestore-collections.json)；修改操作前，依[契約與驗收](ports.md)追到對應入口、出站依賴與反例。

- 修改收錄、封存或視圖時，以兩種來源讀權驗證明細與計數，保留 Item 身分。
- 草稿轉正必須涵蓋並發成功與解除收錄後重送，並查兩端的真實歸屬及操作資格。
