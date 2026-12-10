# Notification 開發指引

先讀[章程](CONTEXT.md)與[詞彙](language.md)。涉及狀態或資料歸屬，核對[模型](model.md)及[集合清冊](firestore-collections.json)；修改操作前，依[契約與驗收](ports.md)追到對應入口、出站依賴與反例。

- 變更收件匣需以同一來源的不同收件者及撤權後的明細、計數驗收。
- 變更事件消費或群組派送時，驗舊事件、重新訂閱、離群與派送前失權。
