# identity

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Principal does not come from an arbitrary transport subject; identity is not authorization.

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Principal"]
    Root --> N1["Trusted entry point verification"]
    Root --> N2["subject · verified identity"]
    Root --> N3["Source use case · independently checks resource and operation access"]
```

Implementation: [principal.ts](identity-principal.core.ts).
