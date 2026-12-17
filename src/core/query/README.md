# query

## 路徑責任總覽

查詢來源定義游標、篩選與授權範圍；null 表示本次遍歷結束，非資料完整性證明。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Query 共用純契約"]
    Root --> N1["cursor.ts · CursorInput／CursorContinuation"]
    Root --> N2["title.ts · TitledResource、排序及 matching"]
```

實作：[cursor.ts](cursor.ts) · [title.ts](title.ts)。
