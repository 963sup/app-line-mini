# GitHub Actions

- **Responsibility**　編排 GitHub Actions 驗收及發布。
- **Ownership**　Rich Menu 工作流程的觸發、job 順序與環境。
- **Boundary**　發布須滿足平台契約及前置驗收，權限繼承父層。
- **Dependencies**　`package.json` 命令與 LINE Rich Menu 發布器。
- **Public API**　`rich-menu.yml` 宣告的 events 與 jobs。
- **Placement**　只放 GitHub workflow YAML，業務發布邏輯在既有 CLI。
- **Naming**　名稱描述觸發或交付內容。
- **Runtime**　依 workflow 指定 runner 與 production environment。
- **Verification**　核對 YAML、命令與觸發路徑，實際發布結果由指定 SHA 的工作記錄及 LINE 回讀驗收。

- **MUST** 變更觸發條件時，核對分支、檔案範圍與對應的驗收或發布工作。
- **MUST** 發布工作引用正式環境設定，並依該能力的發布契約處理驗收失敗。
- **MUST NOT** 將環境密鑰寫入工作流程、日誌或產物。
