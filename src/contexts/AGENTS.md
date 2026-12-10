# contexts

- 以慣用的 GitHub 資源與協作語意推導用例。Account 持有帳戶、Membership 和直接 Owner，IAM 評估 Role、Permission、Grant 與 Action 資格，來源 Context 持有資源的業務規則與狀態。新增跨域命令逐端確認目標資源、資格及提交條件。[統一治理模型](domain-map.md#統一治理模型)

- 跨庫關係預設拒絕。用穩定 ID 解析兩端來源與各自資格，僅採用[具名跨域契約](README.md#具名跨域契約)允許的關係。事件與搜尋結果不能授予新權限。
- 來源章程連到模組規格與驗收。新增跨域消費者時維護[具名映射](context-mapping.json)；集合所有權登記在來源 Context 的 firestore-collections.json。Context 內的整合測試沿用[交易驗收](../../tests/integration/AGENTS.md)。
- 依父層領域定位規則確認子域、事實所有者、語意及關係。涉及所有權或交付條件查來源 `CONTEXT.md`，涉及業務語意查 `language.md`，涉及狀態、交易或領域不變量查 `model.md`，涉及資料歸屬另核對 `firestore-collections.json`。修改操作時依 `ports.md` 追到對應入口、出站依賴、Adapter 與驗收反例；涉及候選跨域協作時查 [Domain Map 的候選協作](domain-map.md#候選協作)。局部非業務變更不必全量閱讀；不能因此略過受影響的不變量或契約。變更現行或候選狀態時同步維護索引；空清冊可以對應查詢型 Context 或尚未接線的設計。
- 文件中的候選操作和空集合清冊不授予依賴。現行接線依[生效矩陣](../../docs/development/architecture.md)，權威移交須先通過適用的 [V2 遷移驗收](../../docs/development/architecture-change-v2.md#v2-遷移與驗收矩陣)。
