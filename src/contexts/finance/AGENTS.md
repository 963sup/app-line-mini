# Finance 作用域指引

先讀[章程](CONTEXT.md)與[統一語言](language.md)判定當前所有者及啟動條件。涉及核銷與結算讀[模型](model.md)，涉及操作、依賴或驗收讀[Port](ports.md)與[關係圖](../domain-map.md#候選協作)。依[現行架構](../../../docs/development/architecture.md)接線，實施前核對適用的 [V2 遷移驗收](../../../docs/development/architecture-change-v2.md#v2-遷移與驗收矩陣)。

- **MUST** 核對核銷角色、原幣金額與固定證據版本，驗證核准重送及跨幣別小計。
- **MUST NOT** 藉群聊確認或付款請求直接標記已結算。 跨域採具名公開契約與已登記依賴，候選設計沒有集合或匯入授權。
- **SHOULD** 先在單一歸屬下驗證一筆申請與單人核銷。
- **SHOULD NOT** 在對帳及保存責任未定前引入匯率或結算模型。
- **MAY** 經審核政策明確後讀取已獲准的案件摘要，仍查當前權限。
