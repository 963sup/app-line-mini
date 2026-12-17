# shadcn · UI 原語 · ARCHITECTURE

## 責任與依賴

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A[Registry 設定] --> B[Base Nova 來源]
    A --> C[CSS 入口與 aliases]
    D[components/ui 元件] --> E[hooks 與 lib 的通用呈現能力]
```

[Registry 設定](../../components.json)

[本層職責矩陣](README.md) · [跨層依賴](../../docs/development/architecture.md) · [設計取捨](SPEC.md#設計決策)
