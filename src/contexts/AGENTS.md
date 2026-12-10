# contexts

- 跨庫關係預設拒絕。用穩定 ID 解析兩端來源與各自資格，僅採用[具名跨域契約](README.md#具名跨域契約)允許的關係。事件與搜尋結果不能授予新權限。
- 來源章程連到模組規格與驗收。新增跨域消費者時維護[具名映射](context-mapping.json)；集合所有權登記在來源 Context 的 firestore-collections.json。Context 內的整合測試沿用[交易驗收](../../tests/integration/AGENTS.md)。
- 依父層領域定位規則確認子域、事實所有者、語意及關係。涉及所有權或交付條件查 `CONTEXT.md`，涉及業務語意查 `language.md`，涉及狀態與交易查 `model.md`，涉及入口、Adapter 或驗收查 `ports.md`。局部非業務變更不必全量閱讀；不能因此略過受影響的不變量或契約。變更現行或候選狀態時同步維護索引；空清冊可以對應查詢型 Context 或尚未接線的設計。
- 文件中的候選操作和空集合清冊不授予依賴。現行接線依[生效矩陣](../../docs/development/architecture.md)，權威移交須先通過適用的 [V2 遷移驗收](../../docs/development/architecture-change-v2.md#v2-遷移與驗收矩陣)。
