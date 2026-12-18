# styles

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Manage only shared styles and themes; do not hold domain state.

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Global styles"]
    Root --> N1["globals.css · global CSS and design tokens"]
    Root --> N2["App / shadcn · presentation consumers"]
```

Implementation: [globals.css](globals.css).
