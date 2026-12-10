# 架構與開發文件

- **Responsibility**　維護可追溯的專案知識。
- **Ownership**　依 [文件分類](README.md#職責矩陣) 管理現有及按需新增的文件。
- **Boundary**　現行規範、目標能力及歷史驗收需標明各自適用狀態。
- **Dependencies**　來源 Context 章程、架構圖、實作與驗收入口。
- **Public API**　README 索引與可定位章節連結。
- **Placement**　依 [文件安置決策樹](README.md#文件安置決策樹) 選責任目錄。
- **Naming**　檔名與標題依文件主題命名。
- **Runtime**　文件在閱讀時提供上下文，命令依所引用環境執行。
- **Verification**　核對相對連結、錨點、命令及聲稱的證據，Markdown 以 `pnpm exec prettier --check <文件>` 檢查。

- **SHOULD NOT** 將可由 CLI 或鎖檔查得的完整目錄複製到各層指引；同一決策保留一處維護位置，其他文件連到該處。

- **MUST** 依 [文件導覽](README.md) 按需定位權威來源，維護現行、目標及歷史狀態；工具與驗收依 [任務路由矩陣](development/README.md#任務路由矩陣)。
