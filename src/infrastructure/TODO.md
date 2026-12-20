# infrastructure · 架構待辦

## 配置衝突 · 統一持久化目錄的分組順序

[目標架構](ARCHITECTURE.md) 採 persistence/firestore/〈Context〉，但[持久化規則](persistence/README.md) 按資料所有者分組。現有 [Issue 儲存實作](persistence/repository/firestore/repository-issue.server.ts) 與 [共用分頁](persistence/firestore/firestore-document-id-page.server.ts) 分屬不同責任。

- [ ] 建議保留 persistence/〈Context〉/firestore/，讓 persistence/firestore/ 只承載無業務語意的共用機制。同步目標樹與文字，避免兩套平行實作。

**驗收方式**　每個來源 Port 只有一個實作位置。共用分頁不依賴 Repository 的資料模型。

## OpenAI

- [x] 拆分六個技術目錄並更新 openai-public-entry-only 依賴限制。

## Google Maps

- [x] 擴充瀏覽器地圖契約，支援拖曳後讀取中心、候選範圍縮放及標記編號，沿用共用載入器。

## Repository 多地點

- [x] 驗證 Firestore 相容讀寫、並行版本衝突與附加地點投影權限。

## 組織地圖

- [x] 以 Firestore 模擬器驗證直接授權、摘要、成員撤銷、移轉與封存的地圖結果。
