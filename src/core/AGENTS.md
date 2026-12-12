# Core

- **MUST** Operation 的 authentication metadata 僅表示傳輸要求。[共用契約](README.md)
- **MUST** 全域資源契約先核對 [Core 契約所有權](README.md#全域資源契約所有權)；AST 匯入白名單涵蓋型別、再匯出與動態匯入，新增外部依賴具備明確准入及驗收。
- **MUST** 版本比較限同一來源串流，游標續頁資訊與來源涵蓋分開，求值所需時間與版本由呼叫端傳入，AST 檢查涵蓋可辨識的非確定性與 I/O 呼叫。
- **MUST** Operation 採 Standard Schema 的結構契約；解析、命令執行與回應接線歸入站 Adapter；Event 訂閱以來源事實推導消費型別，可靠投遞沿用來源與技術 Adapter。

## 共用協定邊界

- **MUST** 依已證明的共同穩定語意及實際消費者共用框架中立的純函式及 Operation、Resource、Principal、Event、Transaction 等既有協定；具名業務契約、業務政策與專屬 Port 保留在來源 Context。
- **MUST NOT** 以共用協定引入具體業務操作、資源狀態、授權政策、平台 SDK、外部 I/O、環境讀取或可變狀態，或因檔案形狀相似就抽取共用業務模型。
- **MUST** 變更共用協定時核對 [README](README.md) 的所有權及依賴規則、現有消費者與適用架構及契約檢查。

## Transaction 協定

- **MUST** 由 Core 的 transaction 模組承擔已證明共用的 Unit of Work（交易執行契約）與 [TransactionScope](transaction/scope.ts)（不透明作用域）；契約表達共同提交、讀取一致性、回呼可能重跑及失敗傳遞的語意，不暴露 DB Client、原生 Transaction 或供應商選項。
- **MUST NOT** 在 Core 實作資料庫交易、持久化、重試迴圈、SDK Client、全域交易狀態或業務 Repository 基底；不得以框架中立的命名包裝供應商型別。
- **MUST** 維持交易協定最小且由真實消費者證明；作用域只在單次執行嘗試的回呼期間有效。具體生命週期、提交、回滾及隔離由 Infrastructure Adapter 實現，業務不變量由來源 Context 決定。
