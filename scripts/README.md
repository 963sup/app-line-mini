# 專案指令

Scripts 將開發意圖轉換為可重複執行的命令；不持有產品業務規則、測試斷言或模擬資料。繼承[根層規則](../AGENTS.md)與[本目錄指引](AGENTS.md)。以 [package.json](../package.json) 為公開命令權威；選測依 [pnpm 指南](../docs/development/pnpm.md#驗收入口)。

## 目錄與所有權

```text
scripts/
├── AGENTS.md
├── README.md
├── check/
│   ├── firebase.ts
│   └── playwright.ts
├── dev/
│   └── line.ts
├── line/
│   └── rich-menu.ts
├── operation/
│   ├── operation-api-route-table.ts
│   ├── operation-contracts.ts
│   └── operation-scaffold.ts
└── verify/
    ├── browser.ts
    ├── full.ts
    ├── node.mjs
    └── pure-tests.json
```

| 位置 | 責任 |
| --- | --- |
| check/ | 環境就緒診斷，唯讀、可獨立執行 |
| dev/ | 本機服務、Worker 及程序生命週期；LINE 真機模式須另行授權 |
| verify/ | 測試分組、完整驗收與隔離分片編排 |
| operation/ | 既有 Operation scaffold、契約及 API 路由表 |
| line/ | 具名 Rich Menu 維運入口 |

原生 CLI 能直接完成的工作留在 package.json。測試與斷言留在 tests 或來源 Context，fixture、seed 與模擬器留在 mocks，產品 Adapter 留在 src。正式 Runtime 不依賴 scripts。禁止新增通用任務框架或未核准生成器。

## 靜態依賴

```mermaid
flowchart TD
  subgraph OWN["scripts/"]
    D["dev/line.ts"]
    O["operation/"]
    L["line/"]
    V["verify/"]
    C["check/"]
  end
  subgraph DEP["來源與消費者"]
    P["package.json"]
    CT["Operation Contracts / routes"]
    T["tests/"]
    I["平台公開能力 / 原生 CLI"]
  end
  P -->|命令入口| O
  P -->|命令入口| L
  P -->|命令入口| V
  P -->|命令入口| C
  P -->|本機啟動| D
  D -->|隔離環境、Vite、Worker| I
  O -->|清冊來源| CT
  L --> I
  V -->|驗收命令| T
  C --> I
```

圖包含匯入、分析來源及命令引用，不是階段順序；正式產品 Runtime 不依賴腳本。

## 依賴白名單

| 來源 | 允許依賴 | 禁止或限制 |
| --- | --- | --- |
| operation/ | 公開契約、既有 AST／框架介面 | check／dry-run 唯讀；不新增未核准生成器 |
| line/ | 既有平台發布契約及具名技術能力 | 不擴大副作用或發布目標 |
| dev/line.ts | Node 子程序、本機模擬器、LINE 配置、Vite 與 Worker | 真機須明確選用 --real 並核對開發專案與 Bot；禁止自動回退正式服務 |
| verify／check | 原生 CLI、既有測試及環境檢查 | 不吞掉非零退出 |

## 公開入口

| 命令 | 目的 |
| --- | --- |
| pnpm check | 型別、Lint、變更格式 |
| pnpm test | 已核對的無外部服務 Node 測試 |
| pnpm test:integration | 其餘 Node 測試，使用新隔離 Emulator |
| pnpm test:e2e | 主 Playwright 套件，使用新隔離 Emulator |
| pnpm build | Vite 建置 |
| pnpm verify | 完整驗收 |

verify:full 是 verify 的相容入口。原子命令、環境檢查、Operation 指令及 Rich Menu CLI 保留，按需選用。LINE 本機啟動依 [LINE 指南](../docs/development/line.md)，正式 Rich Menu 依既有發布規則。pnpm dev:vite 與 pnpm dev:worker 透過 [LINE 啟動器](dev/line.ts) 管理子程序、停止訊號及失敗退出。

## 驗收執行

[完整流程](verify/full.ts) 先跑靜態規則、純測試，再建置及核對產物，最後才啟動整合與瀏覽器環境。Build 可能更新框架路由產物，完整驗收的 typecheck 必須核對建置後工作樹。失敗即停止，保留退出碼、原始診斷與耗時。

[純測試清冊](verify/pure-tests.json) 只列經核對無外部服務需求的檔案；[Node 選檔器](verify/node.mjs) 以現行測試 glob 建立完整集合，拒絕過期或重複清冊。未分類的測試保守歸隔離套件，不代表每個案例都是整合測試。新增或修改案例須核對實際 I/O 與傳遞依賴，再決定是否加入清冊。使用下列唯讀入口檢查分組：

```sh
node scripts/verify/node.mjs pure --list
node scripts/verify/node.mjs integration --list
```

主瀏覽器、Firebase 專項與隔離 Node 套件目前保留各自全新 Emulator。共享種子帳戶及狀態隔離尚未證實前，不合併生命週期或提高 workers。兩分片是明確選項，非預設。以同環境前後實測決定並行、共享及掃描優化，不承諾未測得的加速。

## 驗收要求

- 生成器的 check／dry-run 唯讀，正式寫入限定目標，失敗回傳非零退出碼。
- 本機與 CI 使用相同具名命令，不重跑已覆蓋的檢查。
- 隔離環境、正式資源防護、既有斷言及驗收覆蓋不得削弱。
- 記錄實際命令、選檔、案例數、耗時、退出碼及未完成事項。完整驗收未執行不得宣稱通過。
