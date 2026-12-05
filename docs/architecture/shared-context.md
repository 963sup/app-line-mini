# 共用上下文

共用產物發布於 `.data/repo-context/current/`。查詢會使用已核對來源與雜湊的單一快照。用 `context:inspect` 的 `tier` 查看證據類別，並用 `guides` 欄位查看來源檔從根目錄到最近目錄繼承的規則。

| 產物 | 證據與查詢 |
| --- | --- |
| `manifest.json` | 記錄格式版本、HEAD、來源內容雜湊、依賴與索引器指紋、工具版本和每項產物雜湊。 |
| `context-catalog.json` | 依 Context、Feature Contract、能力、路由、Firestore 集合與跨 Context 依賴聚合。每個集合共用同一組 Rules 與索引候選，呼叫位置另記錄 SDK 與所有者。 |
| `source-index.json` | 以儲存庫相對路徑及檔案 SHA-256 定位 AST 匯入、匯出、呼叫、LSP 符號、Graphify 節點和 Repomix 範圍。符號識別使用相對路徑、行及 UTF-16 欄，並由快照雜湊限定版本。 |
| `graph.json`、`graph.html`、`GRAPH_REPORT.md` | Graphify 拓撲、候選呼叫鏈與關係。Graphify 與 LSP 的符號連結須在檔案、名稱與位置唯一一致。 |
| `repomix.xml` | 文本封裝，逐檔比對快照內容。平常依檔案和行號讀取片段。大型資產及敏感本地資料依快照篩選與 Repomix 排除。 |

## 查詢規則

- **MUST** 使用共用查詢入口核對版本。每次查詢檢查來源與產物雜湊，過期時執行 `pnpm context:refresh`。
- **MUST** 用來源程式碼及對應驗收核對授權、交易與部署。遇到動態路徑或接收者型別，用原生 LSP 查證。Firestore 規則路徑配對提供查驗位置，授權以實際 Emulator 驗收為準。
- **SHOULD** 先用 `pnpm context:query <Context、能力、操作、路由或符號> [--scope 路徑]` 定位，再用 `pnpm context:inspect <檔案> [起始行] [結束行]` 摘取來源。範圍限制命中位置，相關 Rules 與索引仍沿集合關係回查。依來源類別排序，最多回傳 25 筆並附總數。
- **MAY** 使用 `pnpm context:refresh --full` 驗證冷重建。

`context:inspect` 最多摘取 20 行、4,000 字元。指定行號會同步篩選 AST 匯入、呼叫與 LSP 符號。LSP 使用 `pnpm context:definition <檔案> <行> <欄> [操作]`，行與 UTF-16 欄從 1 開始。可查 definition、typeDefinition、references、implementation、hover，或傳新名稱用 rename 預覽。Firestore 根集合可查 `/projects` 或 `/repositories`。使用 `firebase/firestore/transaction` 與 `firebase/firestore/snapshot` 找寫入與訂閱來源。AST 能辨認直接 SDK 呼叫、已註記的 Admin SDK 接收者和可追到常值的集合路徑。

`pnpm context:trace <起點> <終點> [--types]` 以檔案、Route ID、集合路徑或 SDK 能力定位端點，回傳最短的模組匯入路徑。純再匯出模組沿實際匯入名稱及別名追蹤，每一跳保留來源行、所有者及符號。加入 `--types` 可納入純型別依賴。以 LSP 查證實際呼叫與動態選擇。例如從 `/_workspace` 追到 `src/integrations/firebase/client/firestore-collection.ts`，再查 `/repositories` 核對規則候選。

## 更新與失效

同一份快照由已追蹤及未忽略的未追蹤來源組成。一般更新先核對現有快照，失效才複製來源。Graphify 與 Repomix 各用快照副本。批次 LSP 讀取快照並使用已安裝的套件。增量重建按工具、索引器、依賴指紋與檔案雜湊重用 AST 語法及 LSP 文件符號。模組與契約關係依完整檔案清單重連，Graphify 重用自己的 AST 快取，Repomix 重新封裝。

來源或產物變動會讓檢查失敗。每份新快照須完成全部工具、內容交叉檢查與來源回讀，才以原子方式切換 `current`。即時 LSP 查詢前後比對工作樹。安全規則、型別與依賴出現衝突時，以可定位的原始碼及對應驗收結果判定。
