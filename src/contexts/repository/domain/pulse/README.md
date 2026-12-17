# 洞察（Pulse）領域契約

[現行架構 · 領域模組的開發基線](../../../../../docs/development/architecture.md#領域模組的開發基線)

- 洞察是 Repository 的唯讀活動摘要。Pulse 提供 Issue 關閉活動摘要。[GitHub Pulse](https://docs.github.com/en/repositories/viewing-activity-and-data-for-your-repository/using-pulse-to-view-a-summary-of-repository-activity)
- 以穩定的 Repository ID 與經驗證的時間區間查詢。每項指標須明確定義採計的事件、時間欄位和區間邊界。
- 由各來源資源維護其活動事實。洞察從來源資料彙總，並依 IAM 授權限制摘要、計數和明細所使用的資料。
- 驗收涵蓋區間邊界、儲存庫間的資料隔離與撤權後的統計結果。
- 不得因查詢洞察而修改來源資源。

- 查詢者 → Pulse：提交庫識別與 UTC 區間
- Pulse → 來源：核對完整讀權
- 適用時：已授權
  - Pulse → 來源：同一讀取交易取回區間事件
  - Pulse → Pulse：點名前按原 Owner 歸屬及現行成員資格篩選簽到簽退
  - Pulse → 查詢者：授權範圍內的摘要

[來源查詢](../../application/queries/pulse/read-pulse.ts) · [對應驗收](../../tests/integration/pulse/read-pulse.test.ts)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

[Domain](pulse.ts) 定義 UTC 統計區間。[Application Query](../../application/queries/pulse/read-pulse.ts) 先檢查讀權，以同一區間篩選所有來源事件，再衍生參與者、Issue 數與關閉明細。持久化端只查指定範圍的事件。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

同一 Issue 的四筆關閉事件，窗口含 from、不含 until （from 前一毫秒、until）→ 排除；同一 Issue 的四筆關閉事件，窗口含 from、不含 until （from、until 前一毫秒）→ 計入兩筆事件，去重後一項工項。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [pulse.ts](pulse.ts) · [相關測試](../../tests/integration/pulse/read-pulse.test.ts)

[時窗與撤權反例](../../tests/application/repository/pulse.test.ts)涵蓋來源多回傳前後各一筆事件的情況。
