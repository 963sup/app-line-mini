# scheduling

- **Responsibility**　預留共用排程機制能力。
- **Ownership**　目前僅有本指引，尚無實作。
- **Boundary**　現行排程 HTTP 入口在 Routes，工作接線在 Bootstrap。
- **Dependencies**　繼承[父層規則](../AGENTS.md)，首次實作時核對實際依賴。
- **Public API**　目前無匯出或執行入口。
- **Placement**　已有具體跨域消費需求時才加入共用排程機制實作。
- **Naming**　以新增能力與操作命名。
- **Runtime**　首次實作時依實際環境標記並驗證載入邊界。
- **Verification**　`pnpm check:architecture` 保持目錄覆蓋，新增實作時驗證消費者與失敗情境。

- **MUST** 首次實作以具名工作及實際排程協定定義時間基準、觸發驗證、重疊、延遲／漏執行與重送行為；以持久事實與執行識別決定恢復，不能依賴程序常駐、準點或只觸發一次。已有排程入口仍在 Routes／Bootstrap，按實際需求才抽取。
