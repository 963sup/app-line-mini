# shadcn · UI 原語 · PLAN

## 變更時的建議順序

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A["依元件指南核對官方來源、aliases 與相依套件"] --> B["定位實際消費畫面，記錄變更前的鍵盤與焦點順序"]
    B --> C[依驗收案例對照變更前後結果]
    C -->|未覆蓋條件| E[記入核對清單]
```

[元件指南](../../docs/development/stack/shadcn.md) · [驗收案例](SPEC.md) · [核對清單](TODO.md)
