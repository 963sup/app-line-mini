# Schedule 作用域指引

- **MUST** 以 UTC 起訖、跨日、重送與並行改期驗證同一正式行程。
- **MUST NOT** 從 Milestone 期限、聊天確認或派送時間自行成立正式行程。
- **MUST** 用具名安排命令維護 User、User Repository 與 Organization Repository 的單次行程。
- **MUST** 議程查詢沿用 Schedule 事實及來源完整讀權。
- **MUST NOT** 僅憑重疊預查宣稱已保證排他預約。
- **MAY** 在預約資源及競爭前提明確後定義硬衝突與一致性。
- **MUST** `appointment` 模組處理 UTC 起訖，`calendar-entry` 模組持有 Tools 的曆日行程與提醒，驗收保留曆日精度及取消、完成狀態；正式行程與曆日記錄各有入口及集合。[模型](model.md) · [Port](ports.md)
