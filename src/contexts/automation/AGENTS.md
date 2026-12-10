# automation

- **Responsibility**　預留尚待界定的自動化業務範圍。
- **Ownership**　目前僅有章程與詞彙，現行 Actions 由 Repository 維護。
- **Boundary**　首次用例須先釐清與 Repository Actions 的所有權及一致性邊界。
- **Dependencies**　依[Context 共通依賴](../AGENTS.md)。
- **Public API**　目前無程式公開介面。
- **Placement**　有已確認用例與消費者後，依章程建立所需構件。
- **Naming**　依本目錄 [language.md](language.md) 與父層構件規則。
- **Runtime**　繼承 Context 的共享業務核心與 Port 注入約束。
- **Verification**　首次實作時補齊章程中的入口及驗收，並執行 `pnpm check:architecture`。

[章程](CONTEXT.md)記錄待確認的能力、所有權與用例。

- **MUST** 新增具體自動化能力前，在章程界定其資料所有權、觸發來源和公開契約。涉及既有 Repository Actions 時，先核對 [Actions 規則](../repository/domain/actions/AGENTS.md)及兩者的責任邊界。
