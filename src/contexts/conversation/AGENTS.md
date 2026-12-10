# Conversation 作用域指引

先讀[章程](CONTEXT.md)與[統一語言](language.md)判定當前所有者及啟動條件。涉及來源世代和人工決策讀[模型](model.md)，涉及操作、依賴或驗收讀[Port](ports.md)與[關係圖](../domain-map.md#候選協作)。依[現行架構](../../../docs/development/architecture.md)接線，實施前核對適用的 [V2 遷移驗收](../../../docs/development/architecture-change-v2.md#v2-遷移與驗收矩陣)。

- **MUST** 在解析寫回、人工決策與來源撤回時核對同一政策世代及來源版本。
- **MUST NOT** 以群組成員身分代替資源授權，或把確認直接當作下游建立事實。 跨域採具名公開契約與已登記依賴，候選設計沒有集合或匯入授權。
- **SHOULD** 先用保留同一來源識別的單群案例驗證編輯、重送、改期、撤回。
- **SHOULD NOT** 為歷史回填猜測作者身分，或在下游保存原始逐字稿。
- **MAY** 在有具名失效消費者時，依來源版本提供最小失效事實。
