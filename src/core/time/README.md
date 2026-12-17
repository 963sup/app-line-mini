# time

## 路徑責任總覽

UTC 比較座標不代表本地約定時間；拒絕非正規及溢位日期。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["UTC 與日期契約"]
    Root --> N1["utcDayStart／utcDayKey · UTC 日界"]
    Root --> N2["nextUtcHourOfDay · 嚴格下一個窗口"]
    Root --> N3["calendarDayTimestamp／isCalendarDay · 正規日期"]
```

實作：[calendar-day.ts](calendar-day.ts)。
