# Content 作用域指引

- **MUST** 以固定版次校驗引用，將取消讀取與實體清除分開驗收。
- **MUST NOT** 未驗權即發布下載定位，或在有效保存約束仍存在時硬刪。
- **MUST** 依 User Repository 或 Organization Repository 的實際歸屬核對當前讀權及操作資格。
- **SHOULD NOT** 為暫態 LINE 解析複製附件原檔。
- **MAY** 在獨立保留目的獲批准後以原生 Storage 提供具名版本保存。
- **MUST** 依現行 announcement 與 file 模組分配責任；庫內 File 的固定版次由 Content 持有，以來源 Repository 的實際完整讀權、Owner 資格及封存狀態驗權，保留原始物件與固定版次。[移交決議](../../../docs/decisions/README.md#decision-0023) · [模型](model.md) · [Port](ports.md)
- **MUST** 聚合逐筆沿用來源授權及歸屬世代，驗收去重、撤權及失效；公告撤回立即從集合移除。
