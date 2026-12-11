# Core

- 只有實際消費者共享穩定語意時才抽取框架中立的純函式或協定。保留來源業務政策與用例專屬 Port 的所有權；Core 不讀環境或維護可變狀態。Operation 的 authentication metadata 只表示傳輸要求。[共用契約](README.md)

- 全域資源契約先核對 [Core 契約所有權](README.md#全域資源契約所有權)。AST 匯入白名單須涵蓋型別、再匯出與動態匯入；新增外部依賴須有明確准入及驗收。
- 版本比較限同一來源串流。游標續頁資訊與來源涵蓋分開。求值所需時間與版本由呼叫端傳入；AST 檢查涵蓋可辨識的非確定性與 I/O 呼叫。
- Operation 採 Standard Schema 的結構契約；解析、命令執行與回應接線歸入站 Adapter。Event 訂閱以來源事實推導消費型別，可靠投遞沿用來源與技術 Adapter。
