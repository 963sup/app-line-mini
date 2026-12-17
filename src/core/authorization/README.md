# authorization

## 路徑責任總覽

optional 缺值可通過；required 缺值或不相符拒絕。不是資源授權。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["可信 subject 核對"]
    Root --> N1["matchesExpectedSubject · optional binding"]
    Root --> N2["matchesRequiredSubject · required binding"]
```

實作：[expected-subject.ts](expected-subject.ts)。
