# 洞察（Pulse）領域契約

[現行架構 · 領域模組的開發基線](../../../../../docs/development/architecture.md#領域模組的開發基線)

- 洞察是 Repository 的唯讀活動摘要。Pulse 提供 Issue 關閉活動摘要。[GitHub Pulse](https://docs.github.com/en/repositories/viewing-activity-and-data-for-your-repository/using-pulse-to-view-a-summary-of-repository-activity)
- 以穩定的 Repository ID 與經驗證的時間區間查詢。每項指標須明確定義採計的事件、時間欄位和區間邊界。
- 由各來源資源維護其活動事實。洞察從來源資料彙總，並依 IAM 授權限制摘要、計數和明細所使用的資料。
- 驗收涵蓋區間邊界、儲存庫間的資料隔離與撤權後的統計結果。
- 不得因查詢洞察而修改來源資源。

Repository 的具名 Pulse 查詢先判定完整讀權，再在同一讀取交易依 UTC 區間取回事件。點名參與者前依原 Owner 歸屬及現行成員資格篩選簽到、簽退事件。[來源查詢](../../application/queries/pulse/read-pulse.ts) · [對應驗收](../../tests/integration/pulse/read-pulse.test.ts)
