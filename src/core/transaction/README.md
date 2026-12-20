# transaction

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Callbacks may retry; do not retain an expired Scope or perform irreversible external side effects.

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Shared transaction contracts"]
    Root --> N1["TransactionScope · opaque scope for one attempt"]
    Root --> N2["UnitOfWork.run · same atomic consistency boundary"]
    Root --> N3["Adapter · retry and commit"]
    Root --> N4["Source Ports · share the same Scope"]
```

Implementation: [scope.ts](transaction-scope.core.ts) · [unit-of-work.ts](transaction-unit-of-work.core.ts).
