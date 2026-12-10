# schema

- **Responsibility**　預留技術 schema 轉換能力。
- **Ownership**　目前僅有本指引，尚無實作。
- **Boundary**　用例 schema 留在 Context 的 contracts/operations。
- **Dependencies**　繼承[父層規則](../AGENTS.md)，首次實作時核對實際依賴。
- **Public API**　目前無匯出或執行入口。
- **Placement**　已有具體跨域消費需求時才加入技術 schema 轉換實作。
- **Naming**　以新增能力與操作命名。
- **Runtime**　首次實作時依實際環境標記並驗證載入邊界。
- **Verification**　`pnpm check:architecture` 保持目錄覆蓋，新增實作時驗證消費者與失敗情境。
