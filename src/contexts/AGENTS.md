# contexts

- 跨庫關係預設拒絕。用穩定 ID 解析兩端來源與各自資格，僅採用[具名跨域契約](README.md#具名跨域契約)允許的關係。事件與搜尋結果不能授予新權限。
- 來源章程連到模組規格與驗收。新增跨域消費者時維護[具名映射](context-mapping.json)；集合所有權登記在來源 Context 的 firestore-collections.json。Context 內的整合測試沿用[交易驗收](../../tests/integration/AGENTS.md)。
- **MUST** 新增業務能力、決定或變更 Context 邊界、跨域協作前，先查 [Domain Map](domain-map.md)，確認子域、事實所有者、語意及關係；戰略邊界有變更時同步維護，不能以地圖取代具名契約、來源規則或匯入白名單。
- **MUST** 依[文件索引](README.md#領域文件閱讀索引)確認現行所有者。逐域以 model.md 核對狀態與交易，以 ports.md 追到入口、Adapter 及驗收。變更現行或候選狀態時同步維護索引；空清冊可以對應查詢型 Context 或尚未接線的設計。
- 文件中的候選操作和空集合清冊不授予依賴。現行接線依[生效矩陣](../../docs/development/architecture.md)，權威移交須先通過適用的 [V2 遷移驗收](../../docs/development/architecture-change-v2.md#v2-遷移與驗收矩陣)。
