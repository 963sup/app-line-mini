# time

<a id="路徑責任總覽"></a>

## Directory responsibility overview

UTC comparison coordinates do not represent agreed local times; reject noncanonical and overflow dates.

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["UTC and date contracts"]
    Root --> N1["utcDayStart / utcDayKey · UTC day boundary"]
    Root --> N2["nextUtcHourOfDay · next window after the current time"]
    Root --> N3["calendarDayTimestamp / isCalendarDay · canonical dates"]
```

Implementation: [calendar-day.ts](time-calendar-day.core.ts).
