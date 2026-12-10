# Content 作用域指引

先讀[章程](CONTEXT.md)與[統一語言](language.md)判定當前所有者及啟動條件。涉及不可變版次與保存讀[模型](model.md)，涉及操作、依賴或驗收讀[Port](ports.md)與[關係圖](../domain-map.md#候選協作)。依[現行架構](../../../docs/development/architecture.md)接線，實施前核對適用的 [V2 遷移驗收](../../../docs/development/architecture-change-v2.md#v2-遷移與驗收矩陣)。

- **MUST** 以固定版次校驗引用，將取消讀取與實體清除分開驗收。
- **MUST NOT** 未驗權即發布下載定位，或在有效保存約束仍存在時硬刪。 跨域採具名公開契約與已登記依賴，候選設計沒有集合或匯入授權。
- **SHOULD** 先核對 Repository File 是否已能合法承接具體歸檔旅程。
- **SHOULD NOT** 為暫態 LINE 解析複製附件原檔。
- **MAY** 在獨立保留目的獲批准後以原生 Storage 提供具名版本保存。
