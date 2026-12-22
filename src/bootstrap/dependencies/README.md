# Dependency Composition

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Inject required capabilities without introducing a generic Service Locator or cross-request transaction state.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Named dependency providers"]
    Root --> N1["account / content / finance"]
    Root --> N2["iam / points / project"]
    Root --> N3["repository · source Adapter"]
    Root --> N4["Infrastructure · technical implementation"]
    Root --> N5["Context Port · consumer contract"]
```

[Current architecture · Shared transactions](../../../docs/development/architecture.md#共同交易)

Source Port → Dependency provider; Data owner Adapter → Dependency provider; Shared transaction scope → Dependency provider; Dependency provider → Bootstrap named Operation.

| Location                                                    | Responsibility                                                             |
| ----------------------------------------------------------- | -------------------------------------------------------------------------- |
| [account](account/), [iam](iam/)                            | Account and eligibility dependencies                                       |
| [Resource.Financial](resource/resource-financial.server.ts) | Transaction dependencies for budgets and points grants                     |
| [repository](repository/), [project](project/)              | Resources, governance, source reads/writes, and cross-domain collaboration |
| [content](content/), [repository](repository/)              | Source data and event consumption dependencies                             |

Named providers can compose Ports of multiple owners within the current transaction; concrete persistence belongs to [Infrastructure Persistence](../../infrastructure/persistence/README.md). Existing firestore/ paths retain thin provider wiring without owning Firestore collection or document reads/writes. Collection ownership follows source inventories and architecture verification.

Lifecycle: stateless SDKs may be reused; Principal, transaction Scope, and request state are limited to the current execution. Do not execute irreversible external effects inside retryable transaction callbacks.

[Firebase transactions](../../infrastructure/integrations/firebase/README.md)
