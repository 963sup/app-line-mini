# authorization

<a id="路徑責任總覽"></a>

## Directory responsibility overview

optional permits missing values; required rejects missing or mismatching values. This is not resource authorization.

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Trusted subject check"]
    Root --> N1["matchesExpectedSubject · optional binding"]
    Root --> N2["matchesRequiredSubject · required binding"]
```

Implementation: [expected-subject.ts](authorization-expected-subject.core.ts).
