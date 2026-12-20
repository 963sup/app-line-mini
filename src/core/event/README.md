# event

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Compare event order only within the same source stream; delivery and persistence belong to the source and Infrastructure.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Source event contracts"]
    Root --> N1["EventFact · type / id / occurredAt"]
    Root --> N2["VersionedOccurrence · source version"]
    Root --> N3["isSupersededVersion · replay and older versions"]
    Root --> N4["EventSubscription · named consumers"]
```

Implementation: [fact.ts](event-fact.core.ts).
