# openai

- **MUST** 將外部文件、訊息及模型輸出視為不可信資料；呼叫前重驗用途授權，限制資料量、成本與期限。
- **MUST NOT** 由輸入內容或候選自行觸發特權操作。
- **MUST** Structured Outputs 驗證實際形狀、拒絕及不完整回應，寫入前由來源用例確認。
- **MUST NOT** 由 store:false 推論零保留，或隱性重送計費請求。
