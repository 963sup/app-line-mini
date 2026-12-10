# 整合驗收

- **Responsibility**　驗證跨模組、交易與平台協作。
- **Ownership**　整合測試及 client bundle 驗收。
- **Boundary**　資料斷言與 Rules 斷言使用相應的 SDK 身分。
- **Dependencies**　來源公開契約、測試 support 與 Emulator。
- **Public API**　Node 整合案例及 `pnpm check:bundle`。
- **Placement**　跨域行為放本層，單 Context 規則跟隨來源測試。
- **Naming**　案例名稱包含操作、拒絕或一致性情境。
- **Runtime**　資料測試在隔離 Emulator，Bundle 檢查讀本輪建置。
- **Verification**　`pnpm firebase:exec 'node --test <測試檔>'`，Bundle 先 `pnpm build` 再 `pnpm check:bundle`。

- **MUST** 測試 Firestore 交易時使用隔離的 Emulator 資料。驗收重送或並行時，從儲存層重讀最終狀態，核對版本、筆數及事件等受影響事實。[測試用 Firestore](../support/firestore.ts)
- **MUST NOT** 用 Admin SDK 直接讀寫成功作為用戶端通過 Security Rules 的證據；規則驗收須使用對應的用戶端身分與入口。
- **SHOULD** 從本次變更會跨越的契約選測試。涉及另一個 Owner 或 Repository 時加入對照資源，確認結果限於目標範圍。[用量統計案例](actions-usage.test.ts)
- **MAY** 直接建立必要前置資料以隔離待測操作；例如驗證統計查詢時可預置不同日期的 Run，再從查詢入口讀取結果。
