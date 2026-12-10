# Automation 作用域指引

先讀[章程](CONTEXT.md)與[統一語言](language.md)判定當前所有者及啟動條件。涉及委派與執行結果讀[模型](model.md)，涉及操作、依賴或驗收讀[Port](ports.md)與[關係圖](../domain-map.md#候選協作)。依[現行架構](../../../docs/development/architecture.md)接線，實施前核對適用的 [V2 遷移驗收](../../../docs/development/architecture-change-v2.md#v2-遷移與驗收矩陣)。

- **MUST** 在首次執行與每次重試核對流程版本、受限委派與目的命令資格。驗證回應遺失不重複生效。
- **MUST NOT** 將技術工作已認領當作業務執行成功，或讓流程工作直接寫入目的集合。 跨域採具名公開契約與已登記依賴，候選設計沒有集合或匯入授權。
- **SHOULD** 以已發布來源事實與一個可核對的目的動作驗收跨庫切片。
- **SHOULD NOT** 為單一流程預建排程引擎或工作流 DSL。
- **MAY** 在可識別實際消費者及相容契約時發布最小 Run 結果。
