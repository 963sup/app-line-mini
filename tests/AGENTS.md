# 全庫驗收測試

- **Responsibility**　驗證正式入口、契約與架構。
- **Ownership**　跨 Context、框架、平台及瀏覽器驗收，來源領域測試在各 Context。
- **Boundary**　測試證據限於實際入口、斷言與執行環境。
- **Dependencies**　`support/`、mocks、正式契約與相符測試 runner。
- **Public API**　`package.json` 的驗收命令及各測試設定。
- **Placement**　純領域測試跟隨來源 Context，跨域及平台驗收按本層套件分類。
- **Naming**　Node 採 `.test.ts`／`.test.mjs`，Playwright 採 `.spec.ts` 並遵守各設定的選檔規則。
- **Runtime**　Node、Firebase Emulator 或 Playwright，依套件需求隔離。
- **Verification**　按[驗收指南](../docs/development/pnpm.md#驗收入口)執行並記錄案例數、略過與退出碼。

- **MUST** 測試指定可重建的資料及服務邊界。驗收受限操作時，確認拒絕結果及無持久副作用。
- **MUST** 依驗收主張選取入口：瀏覽器行為由使用者操作驗證，資料一致性由操作後重讀驗證。[瀏覽器規則](browser/AGENTS.md) · [整合驗收規則](integration/AGENTS.md)
- **MUST NOT** 透過略過失敗案例、吞掉例外或移除關鍵斷言，使有缺陷的行為通過驗收。
- **SHOULD** 重用 `support/` 中符合情境的測試工具，讓案例保留其業務前提及可觀察結果。

- **MUST** 測試環境、驗收入口或案例分類變更時查 [README](README.md) 相關章節。

- **MUST** 新增或修改 Node 測試時依實際外部服務需求核對[純測試清冊](../scripts/verify/pure-tests.json)；未證明純測試的案例維持隔離，兩組完整互斥。
