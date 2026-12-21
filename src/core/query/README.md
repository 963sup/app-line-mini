# query

<a id="路徑責任總覽"></a>

## Directory responsibility overview

The query source defines cursors, filters, and authorized scope; null means the traversal ended, not proof of data completeness.

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Shared pure Query contracts"]
    Root --> N1["cursor.ts · CursorInput / CursorContinuation"]
```

Implementation: [cursor.ts](query-cursor.core.ts). Global title matching belongs to the [directory public query contract](../../contexts/governance/contracts/organization-public.api.ts).
