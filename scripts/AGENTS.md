# 開發與維運指令

- **Responsibility**　提供專案驗收、生成及維運 CLI。
- **Ownership**　`package.json` scripts 所接入的流程與退出碼。
- **Boundary**　預覽及檢查模式唯讀，生成器限制繼承根層。
- **Dependencies**　原生 CLI、既有架構分析與平台公開入口。
- **Public API**　`package.json` 命令及腳本參數。
- **Placement**　Operation 工具集中 `operation/`，LINE 維運在 `line/`。
- **Naming**　以操作和產物命名，保持命令可辨識。
- **Runtime**　Node 24 或腳本宣告的 Bash，從根目錄執行。
- **Verification**　生成器核對 dry-run／check，流程核對階段順序、產物及失敗退出碼。

- **MUST** 新增或變更公開命令時，在[開發指令](../package.json)同步其用法。
- **MUST** 修改生成器時驗證寫入及其對應的預覽或檢查模式。以 API 路由表為例，產物過期時 `--check` 應回傳非零退出碼並保留原檔。[生成器](operation/operation-api-route-table.ts)
- **MUST NOT** 在 `--dry-run` 或 `--check` 模式寫入目標檔案，或將生成失敗轉成成功退出。

- **MUST** 修改指令或工具接線時查 [README](README.md) 的相應入口與驗收。
