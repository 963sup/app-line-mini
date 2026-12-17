# 專案指令

[現行架構 · 機械化驗收規則](../docs/development/architecture.md#機械化驗收規則)

Scripts 將開發意圖轉換為可重複執行的命令；不持有產品業務規則、測試斷言或模擬資料。繼承`../AGENTS.md`與`AGENTS.md`。以 [package.json](../package.json) 為公開命令權威；選測依 [pnpm 指南](../docs/development/workflow/pnpm.md#驗收入口)。

## 目錄與所有權

| 位置                     | 責任                                                                     |
| ------------------------ | ------------------------------------------------------------------------ |
| [check/](check/)         | 環境就緒診斷與共用 Git 格式選檔；僅明確 `--write` 修復格式               |
| [dev/](dev/)             | 按需環境初始化、本機服務、Worker 及程序生命週期；LINE 真機模式須另行授權 |
| [verify/](verify/)       | Node 測試分組、圖表清冊與衍生索引                                                      |
| [operation/](operation/) | Operation scaffold、契約及 API 路由表                                    |
| [line/](line/)           | 具名 Rich Menu 維運入口                                                  |

圖表清冊由 \`pnpm docs:diagrams\` 依 Git 可見來源與既有 Markdown AST 產生，只寫 \`docs/design/diagrams/catalog.md\`；\`check:architecture\` 比對同一衍生結果且唯讀。此授權不擴展至通用生成器或驗收編排器。

原生 CLI 能直接完成的工作留在 package.json。測試與斷言留在 tests 或來源 Context，fixture、seed 與模擬器留在 mocks，產品 Adapter 留在 src。正式 Runtime 不依賴 scripts。禁止新增通用任務框架或未核准生成器。

## 靜態依賴

<a id="diagram-01"></a>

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

| 來源          | 允許依賴                                           | 禁止或限制                                                                                                    |
| ------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| operation/    | 公開契約、既有 AST／框架介面                       | check／dry-run 唯讀；不新增未核准生成器                                                                       |
| line/         | 既有平台發布契約及具名技術能力                     | 不擴大副作用或發布目標                                                                                        |
| dev/rename.ts | 原生 TypeScript Compiler API、Git 追蹤清冊         | [更名預覽與摘要核對](../docs/development/tooling/typescript-native-lsp.md#批量更名具名函式)，僅明示套用時寫入 |
| dev/line.ts   | Node 子程序、本機模擬器、LINE 配置、Vite 與 Worker | 真機須明確選用 --real 並核對開發專案與 Bot；禁止自動回退正式服務                                              |
| verify／check | 原生 CLI、既有測試及環境檢查                       | 不吞掉非零退出                                                                                                |

## 公開入口

[setup.sh](dev/setup.sh) 只準備指定的環境能力並傳遞呼叫者的命令與退出碼，缺少 pnpm 時可直接由 Bash 執行；已有相符版本可用 `pnpm dev:setup`。詳見 [環境準備](../docs/development/workflow/pnpm.md#新工作階段的環境準備)，不新增驗收編排器。

具名命令由 [package.json](../package.json) 維護。`pnpm dev:vite` 與 `pnpm dev:worker` 透過 [LINE 啟動器](dev/line.ts) 管理子程序、停止訊號及失敗退出。[LINE 開發指南](../docs/development/integrations/line/README.md) · [Rich Menu 發布](../.github/README.md#公開入口)

## 驗收執行

依 [pnpm 驗收指南](../docs/development/workflow/pnpm.md#驗收入口) 選擇獨立能力，不提供全量本機編排器。Build 可能更新路由產物；若需要 Build 與 typecheck，先建置再檢查型別。

[純測試清冊](verify/pure-tests.json) 只列經核對無外部服務需求的檔案；[Node 選檔器](verify/node.mjs) 以現行測試 glob 建立完整集合，拒絕過期或重複清冊。未分類的測試保守歸隔離套件，不代表每個案例都是整合測試。新增或修改案例須核對實際 I/O 與傳遞依賴，再決定是否加入清冊。使用下列唯讀入口檢查分組：

```sh
node scripts/verify/node.mjs pure --list
node scripts/verify/node.mjs integration --list
node scripts/verify/node.mjs all --list
```

主瀏覽器、Firebase 專項與隔離 Node 套件目前保留各自全新 Emulator。共享種子帳戶及狀態隔離尚未證實前，不合併生命週期或提高 workers。Playwright 的隔離組與序列組由 package.json 具名入口及 CI Matrix 分派，不再複製本機工作區。以同環境前後實測決定並行、共享及掃描優化，不承諾未測得的加速。

## 驗收要求

- 生成器的 check／dry-run 唯讀，正式寫入限定目標，失敗回傳非零退出碼。
- 本機與 CI 使用相同具名命令，不重跑已覆蓋的檢查。
- 隔離環境、正式資源防護、既有斷言及驗收覆蓋不得削弱。
- 記錄實際命令、選檔、案例數、耗時、退出碼及未完成事項。完整驗收未執行不得宣稱通過。
