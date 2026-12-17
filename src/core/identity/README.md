# identity

## 路徑責任總覽

Principal 不來自任意傳輸 subject，身分不等於授權。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Principal"]
    Root --> N1["可信入口驗證"]
    Root --> N2["subject · 已驗證身分"]
    Root --> N3["來源用例 · 獨立核對資源與操作資格"]
```

實作：[principal.ts](principal.ts)。
