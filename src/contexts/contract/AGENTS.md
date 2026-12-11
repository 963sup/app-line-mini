# Contract 開發指引

- **MUST** 登錄與修訂測固定證據版本、同一 requestId 換內容、兩人同時追加同一版。
- **MUST** 變更追溯時驗證同庫、標的與工作兩端，關閉來源 Issue 後重讀歷史基準。
- **MUST** 詳情在同一快照驗證庫讀權並解析基準與追溯；讀取變更須驗證撤除完整讀權後，僅有摘要資格無法取回清單或詳情。
- **MUST** Baseline、ContractItem 與 Evidence 由合約模組持有，保留固定版本及舊登錄收據的相容格式；Issue Trace 按自身關係交易更新。[模型](model.md) · [Port](ports.md)
