# contexts

- **MUST** 以慣用的 GitHub 資源與協作語意推導用例；Account 持有帳戶、Membership 和直接 Owner，IAM 評估 Role、Permission、Grant 與 Action 資格，來源 Context 持有資源業務規則與狀態。新增跨域命令逐端確認目標資源、資格及提交條件。[統一治理模型](domain-map.md#統一治理模型)
- **MUST** 依 [七種治理作用域](domain-map.md#resource-scope-與-business-capability) 定位資源，逐項定義具名操作的適用作用域、來源資格及業務政策；跨作用域查詢沿來源公開契約重新授權。
- **MUST** 跨庫關係預設拒絕，以穩定 ID 解析兩端來源與各自資格，僅採用[具名跨域契約](README.md#具名跨域契約)允許的關係。
- **MUST NOT** 以事件或搜尋結果授予新權限。
- **MUST** 來源章程連到模組規格與驗收；新增跨域消費者時維護[具名映射](context-mapping.json)，集合所有權登記在來源 Context 的 firestore-collections.json，Context 內整合測試沿用[交易驗收](../../tests/integration/AGENTS.md)。
- **MUST** 從 [局部開發入口](README.md#從需求找到修改點)選擇相關章程、模型或 Port。新增 Domain Module 時按實際用例查[現行能力矩陣](../../docs/development/architecture.md#領域模組的開發基線)，沿用適用公開契約與正式入口，核對受影響的不變量、授權、交易及公開契約；變更所有權或生效狀態時同步維護索引與資料清冊。
- **MUST NOT** 以候選操作或空集合清冊授予依賴。
- **MUST** 現行接線依[生效矩陣](../../docs/development/architecture.md)，權威移交先通過適用的 [V2 遷移驗收](../../docs/development/architecture-change-v2.md#v2-遷移與驗收矩陣)。
- **MUST** Resource Relationship 依 [Domain Map](domain-map.md#resource-relationship) 的具名來源；投影持有衍生輸出與重建責任，來源持有原始事實、關係寫入與當前揭露資格。

## Operation 與資源邊界

- **MUST** 依單一業務意圖、來源不變量及作用域定義 Operation；新契約以 `context.resource.action` 具名識別，由來源 Context 持有輸入、輸出與用例，沿用已發布 ID 與相容協定。
- **MAY** 同域既有具名分派共用傳輸。
- **MUST** 明確定義適用的 Actor、Resource、Action、Authorization、Policy、State、Event；以來源資源識別、所有權及治理作用域決定操作，並由來源用例驗證資格、政策及合法狀態轉移。
- **MUST** 透過提供方的公開具名契約組合跨域能力，保留單一事實所有者與共同提交邊界。
- **MUST NOT** 以跨域 `kind × action` 通用管理工具反向決定 Domain Model、跨域匯入私有實作、複製來源政策，或為拆分操作而破壞同一交易的不變量。
- **MUST** 新增或變更操作時核對合法 Resource × Action、契約與正式入口、來源授權、拒絕後狀態及結果重讀；依風險驗證重送與並行。參照 [領域開發基線](README.md) 及 [Operation 契約](../core/operation/README.md)。
