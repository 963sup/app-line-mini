# 洞察（Pulse）領域規則

- **MUST** 洞察是 Repository 的唯讀活動摘要。分頁顯示名稱為「洞察」，路徑段使用 `pulse`。[GitHub Pulse](https://docs.github.com/en/repositories/viewing-activity-and-data-for-your-repository/using-pulse-to-view-a-summary-of-repository-activity)
- **MUST** 以穩定的 Repository ID 與經驗證的時間區間查詢。每項指標須明確定義採計的事件、時間欄位和區間邊界。
- **MUST** 由各來源資源維護其活動事實。洞察從來源資料彙總，並依 IAM 授權限制摘要、計數和明細所使用的資料。
- **MUST NOT** 因查詢洞察而修改來源資源，或透過統計揭露操作者無權讀取的活動。
- **MUST** 驗收涵蓋區間邊界、儲存庫間的資料隔離與撤權後的統計結果。
