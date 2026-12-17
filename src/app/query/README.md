# query

快取只承載來源投影。身分、授權範圍或版本改變時，由 Feature 失效並依當前資格重讀。不得以舊快取推斷授權。

## 路徑責任總覽

選鍵與影響範圍由來源 Feature 決定；不觸及撤權後的替代 Query。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Query 重讀"]
    Root --> N1["refreshSources · exact keys"]
    Root --> N2["refreshFamilies · prefix keys"]
    Root --> N3["refreshMatching · 捕獲原 Query、同批去重"]
    Root --> N4["取消未完成讀取後 invalidate 原 Query"]
```

實作：[refresh.ts](refresh.ts) · [讀取政策](policy.ts)。來源讀取失敗時，不以 Query 保留的上一份資料或資格繼續披露或執行。
