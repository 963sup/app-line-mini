# shadcn · UI 原語 · ARCHITECTURE

## 責任與依賴

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A[Registry configuration] --> B[Base Nova source]
    A --> C[CSS entry point and aliases]
    D[components/ui primitives] --> E[Shared UI utilities in hooks and lib]
```

[Registry 設定](../../components.json)

[本層職責矩陣](README.md) · [跨層依賴](../../docs/development/architecture.md) · [設計取捨](SPEC.md#設計決策)
