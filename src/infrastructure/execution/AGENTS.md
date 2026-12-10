# execution

- **Responsibility**　預留通用執行機制能力。
- **Ownership**　目前僅有本指引，尚無實作。
- **Boundary**　具名用例接線由 Bootstrap 管理。
- **Dependencies**　繼承[父層規則](../AGENTS.md)，首次實作時核對實際依賴。
- **Public API**　目前無匯出或執行入口。
- **Placement**　已有具體跨域消費需求時才加入通用執行機制實作。
- **Naming**　以新增能力與操作命名。
- **Runtime**　首次實作時依實際環境標記並驗證載入邊界。
- **Verification**　`pnpm check:architecture` 保持目錄覆蓋，新增實作時驗證消費者與失敗情境。

- **MUST** 首次實作依工作性質界定完成條件、執行期限、資源與並行上限、取消及清理；有可靠交付需求時先保存工作，再依現有投遞機制恢復，不將記憶體中的 Promise 或計時器當成持久工作。
- **SHOULD** 先使用原生 async／await、AbortSignal 與既有平台能力，避免通用 Executor 或預建工作框架。
