# 洞察（Pulse）領域規則

- **Responsibility**　唯讀活動摘要的時間區間與聚合。
- **Ownership**　Pulse 窗口、關閉次數與不同 Issue 數的定義。
- **Boundary**　來源授權在查詢入口判定，聚合不改寫來源事件。
- **Dependencies**　繼承 Repository 與 Context 的 Domain 依賴限制。
- **Public API**　`pulse.ts` 的 pulseWindow、summarizePulse，經 persistence 契約供 Adapter 使用。
- **Placement**　純領域模型留在此模組，I/O 與交易執行由 Application Port 及 Adapter 承接。
- **Naming**　Pulse、closures、issues 與 UTC 日期。
- **Runtime**　共享純業務程式。
- **Verification**　依 Context 父層命令執行 `src/contexts/repository/tests/integration/pulse/read-pulse.test.ts`，涵蓋下方不變量。

- **MUST** 洞察是 Repository 的唯讀活動摘要。Pulse 提供 Issue 關閉活動摘要。[GitHub Pulse](https://docs.github.com/en/repositories/viewing-activity-and-data-for-your-repository/using-pulse-to-view-a-summary-of-repository-activity)
- **MUST** 以穩定的 Repository ID 與經驗證的時間區間查詢。每項指標須明確定義採計的事件、時間欄位和區間邊界。
- **MUST** 由各來源資源維護其活動事實。洞察從來源資料彙總，並依 IAM 授權限制摘要、計數和明細所使用的資料。
- **MUST** 驗收涵蓋區間邊界、儲存庫間的資料隔離與撤權後的統計結果。
- **MUST NOT** 因查詢洞察而修改來源資源。
