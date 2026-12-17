# styles

## 路徑責任總覽

只管理共用樣式與主題，不承載領域狀態。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["全域樣式"]
    Root --> N1["globals.css · 全域 CSS 與 Design Tokens"]
    Root --> N2["App／shadcn · 呈現消費者"]
```

實作：[globals.css](globals.css)。
