# 目錄與檔案歸屬

按事實所有者、業務不變量與執行邊界選擇位置。現行目錄映射、公開介面、命名及驗收見 [TanStack Start 架構](architecture.md)（我們正在前往 [V2 目標架構](architecture-change-v2.md)）。Context 專用變更依來源 `CONTEXT.md`、`language.md` 與適用的局部指引定位。

遷移 Operation 時，從現有入口核對操作者、資源、授權、交易及輸出，再決定是否擴充公開介面。同步契約、測試、清冊與 HTTP 路由表的步驟見 [Operation 開發指南](operations.md)。

比對搬移前後的依賴時，用[架構視圖](graphify.md#有向業務架構視圖)正規化路徑，再核對符號、集合所有權及 SDK 呼叫。依[變更範圍](pnpm.md#按變更選擇)選擇驗收。

用[模組地圖](../../src/contexts/domain-map.md#domain-module-map)找來源事實與不變量。相同聚合內的值、實體與轉移可放在同一個具名 Domain Module；讀取結果依實際消費者放在原用例、Port 或其公開契約。候選設計以章程、詞彙、模型與 Port 說明保存。
