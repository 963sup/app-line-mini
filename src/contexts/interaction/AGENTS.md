# Interaction 開發指引

先讀[章程](CONTEXT.md)與[詞彙](language.md)。涉及狀態或資料歸屬，核對[模型](model.md)及[集合清冊](firestore-collections.json)；修改操作前，依[契約與驗收](ports.md)追到對應入口、出站依賴與反例。

- 改動綁定或交談處理時分別核對 Bot、群組、資源世代與操作者，並以先離群、後重送的順序驗收。
- 調整模型或派送邊界時重播來源撤回、政策換代及回應遺失。以實際 Tools、摘要與來源讀權核對結果。
