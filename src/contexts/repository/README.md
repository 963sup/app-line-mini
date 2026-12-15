# Repository 開發導覽

[現行架構 · 領域模組的開發基線](../../../docs/development/architecture.md#領域模組的開發基線)

Repository 管理儲存庫歸屬、庫內工作、協作、活動及來源事件。Content 持有檔案版次，Project 持有收錄，Repository 持有協作收件匣。

## 程式安置

- 建立、移轉、封存與授權先查 `repository`。版本歷史與分支操作另查[版本模型](model.md#資料版本控制最小-domain-module)。
- 工作狀態與留言查 `issue`，父子及依賴關係查 `issue-relation-graph`。標籤、里程碑、討論與 Wiki 修訂各有獨立模組。
- 簽到簽退查 `activity`，距離與座標查 `location`。活動概況、貢獻統計與流量分別查 `pulse`、`contribution`、`traffic`。
- 追查事件效果時，先區分自動化執行（`actions`）、關注政策（`subscription`）、個人收件（`inbox`）與群組派送（`delivery`）。

## 公開入口

[公開契約](contracts/) · [操作與驗收](ports.md) · [Issue 與留言管理](../../../tests/e2e/repository-issues.spec.ts)。
