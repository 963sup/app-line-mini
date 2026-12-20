# shadcn · UI 原語 · PLAN

## 變更時的建議順序

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A["Check the official source, aliases and dependencies against the component guide"] --> B["Find the screens that use the component and record keyboard navigation and focus order before editing"]
    B --> C[Compare acceptance results before and after the change]
    C -->|Missing coverage| E[Add to the checklist]
```

[元件指南](../../../docs/development/stack/shadcn.md) · [驗收案例](SPEC.md) · [核對清單](../../TODO.md#shadcn)
