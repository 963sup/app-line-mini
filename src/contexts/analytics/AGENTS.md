# Analytics 作用域指引

先讀[章程](CONTEXT.md)與[統一語言](language.md)判定當前所有者及啟動條件。涉及口徑與資料覆蓋讀[模型](model.md)，涉及操作、依賴或驗收讀[Port](ports.md)與[關係圖](../domain-map.md#候選協作)。依[現行架構](../../../docs/development/architecture.md)接線，實施前核對適用的 [V2 遷移驗收](../../../docs/development/architecture-change-v2.md#v2-遷移與驗收矩陣)。

- **MUST** 定義時間窗、來源、去重、讀取資格及完整性，並驗證不可讀項目對計數無貢獻。
- **MUST NOT** 把缺頁當作零，或把衍生結果當來源權威。 跨域採具名公開契約與已登記依賴，候選設計沒有集合或匯入授權。
- **SHOULD** 先查詢有界可讀來源並即時計算，量測後才考慮持久化。
- **SHOULD NOT** 因查詢方便複製與長期保存來源明細。
- **MAY** 經量測有需要後建立可重算或失效的衍生快照。
