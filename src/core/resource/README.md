# resource

## 路徑責任總覽

業務狀態與來源資格不在 Core 推導。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Resource 共用識別與值"]
    Root --> N1["ref.ts／scope.ts · 穩定身分與作用域"]
    Root --> N2["namespace.ts · 名稱與 Slug"]
    Root --> N3["input.ts · 輸入契約"]
    Root --> N4["version.ts · 安全版次"]
    Root --> N5["coordinates.ts／location.ts · 定位與位置值"]
```

實作：[ref.ts](ref.ts) · [scope.ts](scope.ts) · [namespace.ts](namespace.ts) · [input.ts](input.ts) · [version.ts](version.ts) · [coordinates.ts](coordinates.ts) · [location.ts](location.ts)。
