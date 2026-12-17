# event

## 路徑責任總覽

事件順序只在相同來源 stream 內比較；派送與持久化由來源及 Infrastructure 負責。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["來源事件契約"]
    Root --> N1["EventFact · type／id／occurredAt"]
    Root --> N2["VersionedOccurrence · source version"]
    Root --> N3["isSupersededVersion · 重送及較舊版"]
    Root --> N4["EventSubscription · 具名消費者"]
```

實作：[fact.ts](fact.ts)。
