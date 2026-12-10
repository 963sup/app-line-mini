# Content 作用域指引

涉及業務行為、所有權或交付時，依[章程](CONTEXT.md)判定當前所有者及啟動條件；涉及業務語意時查[統一語言](language.md)。涉及不可變版次與保存讀[模型](model.md)，涉及操作、依賴或驗收讀[Port](ports.md)與[關係圖](../domain-map.md#候選協作)。

- **MUST** 以固定版次校驗引用，將取消讀取與實體清除分開驗收。
- **MUST NOT** 未驗權即發布下載定位，或在有效保存約束仍存在時硬刪。
- **SHOULD** 先核對 Repository File 是否已能合法承接具體歸檔旅程。
- **SHOULD NOT** 為暫態 LINE 解析複製附件原檔。
- **MAY** 在獨立保留目的獲批准後以原生 Storage 提供具名版本保存。
