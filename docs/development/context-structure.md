# 目錄與檔案歸屬

按事實所有者、業務不變量與執行邊界選擇位置。現行目錄映射、公開介面、命名及驗收見 [TanStack Start 架構](architecture.md)（我們正在前往 [V2 目標架構](architecture-change-v2.md)）。Context 專用變更先讀所屬 `AGENTS.md`、`CONTEXT.md` 和 `language.md`。

遷移操作時同步維護 HTTP/RPC 入口、用例契約、測試與操作清冊。先查既有操作，沿入口確認 Actor、資源、原子性、授權與輸出，再判斷是否需要新增公開介面。[Operation 開發指南](operations.md)

搬移前後可執行架構驗證器的 `--view`，以映射正規化路徑並比對符號、依賴、集合所有權及 SDK 呼叫。涉及 HTTP 路由對照表時執行 `pnpm docs:api`。檢查各環境與既有使用者旅程使用 `pnpm verify:full`。[Graphify](graphify.md) · [驗收入口](pnpm.md#驗收入口)
