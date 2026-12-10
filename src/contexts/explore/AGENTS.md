# explore

- **Responsibility**　依來源當下權限瀏覽、搜尋並產生結果投影。
- **Ownership**　擁有瀏覽排序、搜尋比對與結果語意，目前直接讀取來源，沒有自有持久集合。
- **Boundary**　來源資料與授權由提供方決定，索引、Topics、Collections、Trending 的啟用條件見章程。
- **Dependencies**　依[Context 共通依賴](../AGENTS.md)。
- **Public API**　`contracts/index.ts` 的 SearchHit、`contracts/application.ts` 的 browseResources、searchResources 與 SearchScope。
- **Placement**　搜尋查詢與 Port 在 `application`，文字比對在 `domain/search`。
- **Naming**　依本目錄 [language.md](language.md) 與父層構件規則。
- **Runtime**　繼承 Context 的共享業務核心與 Port 注入約束。
- **Verification**　依 [CONTEXT.md](CONTEXT.md) 選正式入口與測試，命令依父層 Verification。

依[章程](CONTEXT.md)確認所有權與交付範圍，[通用語言](language.md)定義術語。跨域共同不變量見[跨域規則](../AGENTS.md)。

## 不變量

- **MUST NOT** 透過探索修改來源資源。
- **SHOULD** 瀏覽入口需要搜尋候選資料時，沿用 Explore 查詢。

## 搜尋規則

- **MUST** 支援跨領域的全域及指定 Scope 搜尋，依查詢條件、來源可見性及 IAM 當下授權篩選候選項目，再產生清單、摘要與計數。
- **MUST** 若引入持久搜尋索引，每個來源資源至多一筆有效索引，以來源類型、穩定識別及版本更新。資源變更、移轉或刪除後更新索引。
- **MUST** 持久索引採事件更新時，對重送事件去重。
- **MUST NOT** 以舊版本覆蓋較新版本或刪除標記。
- **MUST NOT** 將索引當作來源資源的權威紀錄，或以可被發現性變更資源的可見性及授權。
- **MUST NOT** 透過結果、摘要、建議、自動完成或統計洩漏未授權資訊。索引尚未更新時同樣適用。
- **MAY** 採最終一致更新衍生索引。

## 驗收

- **MUST** 對同一選集以有權與無權的操作者分別查詢，確認結果和計數一致遵守可見範圍。撤權後使用舊索引重查，確認受保護資料不再出現。
