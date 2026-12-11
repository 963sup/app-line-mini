# contexts

- 以慣用的 GitHub 資源與協作語意推導用例。Account 持有帳戶、Membership 和直接 Owner，IAM 評估 Role、Permission、Grant 與 Action 資格，來源 Context 持有資源的業務規則與狀態。新增跨域命令逐端確認目標資源、資格及提交條件。[統一治理模型](domain-map.md#統一治理模型)

- 依 [七種治理作用域](domain-map.md#resource-scope-與-business-capability) 定位資源；逐項定義具名操作的適用作用域、來源資格及業務政策。跨作用域查詢沿來源公開契約重新授權。
- 跨庫關係預設拒絕。用穩定 ID 解析兩端來源與各自資格，僅採用[具名跨域契約](README.md#具名跨域契約)允許的關係。事件與搜尋結果不能授予新權限。
- 來源章程連到模組規格與驗收。新增跨域消費者時維護[具名映射](context-mapping.json)；集合所有權登記在來源 Context 的 firestore-collections.json。Context 內的整合測試沿用[交易驗收](../../tests/integration/AGENTS.md)。
- 從 [局部開發入口](README.md#從需求找到修改點)選擇相關章程、模型或 Port。新增 Domain Module 時按實際用例查[現行能力矩陣](../../docs/development/architecture.md#領域模組的開發基線)，沿用適用的公開契約與正式入口。受影響的業務不變量、授權、交易與公開契約須一同核對。變更所有權或生效狀態時同步維護索引與資料清冊。
- 文件中的候選操作和空集合清冊不授予依賴。現行接線依[生效矩陣](../../docs/development/architecture.md)，權威移交須先通過適用的 [V2 遷移驗收](../../docs/development/architecture-change-v2.md#v2-遷移與驗收矩陣)。

- Resource Relationship 依 [Domain Map](domain-map.md#resource-relationship) 的具名來源。投影持有衍生輸出與重建責任；來源持有原始事實、關係寫入與當前揭露資格。

- **MUST** 操作原子化、契約具名化、資源明確化、流程可組合化、基礎設施共用化。依單一業務意圖、來源不變量及作用域定義操作，使用 `context.resource.action` 具名契約；同域既有具名分派可共用傳輸。**MUST NOT** 以跨域 `kind × action` 通用管理工具反向決定 Domain Model，或為拆分操作而破壞同一交易的不變量。新增或變更操作時核對合法 Resource × Action、來源授權及結果重讀。
