# resource

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Core does not derive business state or source eligibility.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Shared Resource identity and values"]
    Root --> N1["ref.ts / scope.ts · stable identity and scope"]
    Root --> N2["namespace.ts · names and slugs"]
    Root --> N3["input.ts · input contracts"]
    Root --> N4["version.ts · safe versions"]
    Root --> N5["coordinates.ts / location.ts · geolocation and location values"]
```

Implementation: [ref.ts](ref.ts) · [scope.ts](scope.ts) · [namespace.ts](namespace.ts) · [input.ts](input.ts) · [version.ts](version.ts) · [coordinates.ts](coordinates.ts) · [location.ts](location.ts).
