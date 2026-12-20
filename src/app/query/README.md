# query

Cache contains only source projections. When identity, authorized scope, or version changes, the Feature invalidates and rereads under current eligibility. Do not infer authorization from stale cache.

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Source Feature determines key selection and scope of impact; do not touch replacement Queries after revocation.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Query refresh"]
    Root --> N1["refreshSources · exact keys"]
    Root --> N2["refreshFamilies · prefix keys"]
    Root --> N3["refreshMatching · capture the original Query and deduplicate per batch"]
    Root --> N4["Cancel unfinished reads, then invalidate original Query"]
```

Implementation: [refresh.ts](query-refresh.model.ts) · [Read policy](query-policy.model.ts). When source read fails, do not continue disclosure or execution using previous data or eligibility retained by a Query.
