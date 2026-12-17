# Project 視圖

[現行架構 · 讀取、快取與重讀](../../../../../docs/development/architecture.md#讀取快取與重讀)

同一批已授權 Project Item → selectProjectItems 統一標題篩選、來源順序及同名 ID 排序；selectProjectItems 統一標題篩選、來源順序及同名 ID 排序 → 正式頁與 Tools 共用 ProjectSavedView；正式頁與 Tools 共用 ProjectSavedView → Table；正式頁與 Tools 共用 ProjectSavedView → Board；正式頁與 Tools 共用 ProjectSavedView → Roadmap。

不新增資料來源或欄位副本。

[GitHub 的視圖版型設計](https://docs.github.com/en/issues/planning-and-tracking-with-projects/customizing-views-in-your-project/changing-the-layout-of-a-view)

## Table

預設和已儲存 Table 共用 \`ProjectTableView\`。以共用陣列投影替換僅用於篩選排序的第二套 Row Model，保留 TanStack Virtual、穩定 Item ID、超過 60 列的虛擬顯示與完整顯示切換。空專案保留表頭與草稿入口；預設表格的篩選、封存及 Item 詳情由 Router Search Params 保存。已儲存視圖與 Tools 表格均沿用 Field Cell 操作。

## Board 與 Roadmap

Board 依單選或 Iteration 欄位分組，同欄位值命令移動卡片。Roadmap 依已選 Date、Iteration 或來源 Milestone 日期呈現時間軸；未排程與起訖矛盾項目保持可見。二者與 Table 共享篩選與排序，不建立獨立工作資源。拖曳及排序擴展仍依 [Project 章程](../../../../contexts/project/CONTEXT.md#實作基準與目標模型)。

欄位定義、值、預設值與選項退役沿用來源具名契約及版本控制；不推定 Project Status 等於 Issue 結案。驗收： [共同投影](../../../../../tests/contract/project-view-selection.test.ts) · [Project 旅程](../../../../../tests/e2e/project-collaboration.spec.ts) · [長表格](../../../../../tests/browser/projects.spec.ts)。

## Matrix

[工項矩陣](../../../../contexts/project/CONTEXT.md#工項矩陣)沿用同一組篩選與排序。每個來源庫每頁最多顯示 18 欄，固定首欄以便小螢幕橫向捲動。列合計跨頁計算。展開儲存格可進入既有項目詳情。[文件到矩陣的行動版驗收](../../../../../tests/e2e/repository-versions.spec.ts)涵蓋部分失敗與重送。
