# 全庫驗收測試

驗證正式入口、跨域、平台、架構及瀏覽器；純單一 Context 業務測試跟隨來源。

繼承 `../AGENTS.md` 與 `AGENTS.md`。現行架構依 [architecture.md](../docs/development/architecture.md)。

## 職責矩陣

| 構件              | 所有權                                                                                    | 不負責               |
| ----------------- | ----------------------------------------------------------------------------------------- | -------------------- |
| architecture/     | AST、契約與所有權                                                                         | 取代 Runtime 驗收    |
| contract/         | 外部與傳輸協定                                                                            | 宣告真實平台已驗收   |
| integration/      | 跨域、交易、事件及 Bundle                                                                 | 以 mock 代替授權證據 |
| browser/          | 表單、導覽、響應式與瀏覽器能力                                                            | 重複枚舉業務規則     |
| e2e/              | 關鍵跨系統使用者旅程                                                                      | 全量 CRUD 或政策組合 |
| firebase/         | Firebase 專項                                                                             | 正式資料測試         |
| rich-menu-render/ | 選單渲染                                                                                  | 發布成功證據         |
| support/          | 測試工具                                                                                  | 產品用例             |
| 具名根層案例      | [Rich Menu 發布](rich-menu-publish.test.ts)與[工作區查詢](workspace-query-scopes.test.ts) | 無責任雜物           |

## 靜態依賴

<a id="diagram-01"></a>

```mermaid
flowchart TD
  subgraph OWN["tests/"]
    A["architecture/"]
    C["contract/"]
    I["integration/"]
    B["browser/"]
    J["e2e/"]
    F["firebase/"]
    R["rich-menu-render/"]
    S["support/"]
  end
  subgraph DEP["來源與消費者"]
    SRC["src/ · 正式入口"]
    M["mocks/"]
    E["Firebase Emulator"]
    PW["Node / Playwright"]
  end
  A -->|分析| SRC
  C --> SRC
  I --> SRC
  I --> S
  B --> S
  J --> S
  J -->|正式旅程| SRC
  J --> PW
  F --> S
  R --> PW
  S --> M
  S --> E
  B -->|正式頁面| SRC
  B --> PW
```

圖為測試依賴、分析目標與執行介面摘要。正式 Runtime 不得反向依賴測試工具；開發模式接線依既有隔離規則。

## 依賴白名單

| 來源                              | 允許依賴                       | 禁止或限制               |
| --------------------------------- | ------------------------------ | ------------------------ |
| architecture/                     | 原始碼、AST、契約及設定        | 不藉修改白名單掩蓋缺陷   |
| contract/                         | 公開協定、必要 SDK、fixture    | 模擬不等同真實平台       |
| integration/、firebase/           | 正式入口、support、Emulator    | Admin 成功不能代替 Rules |
| browser/、e2e/、rich-menu-render/ | Playwright、正式畫面與隔離服務 | 不得繞過待測操作         |
| support/                          | 測試工具及 mocks               | 不承擔業務政策           |

## 內部構件分類

| 構件                | 安置規則             |
| ------------------- | -------------------- |
| .test.ts／.test.mjs | Node；依來源責任安置 |
| .spec.ts            | 依各 runner 設定選檔 |
| 共用測試工具        | support/             |
| 種子、fixture       | mocks/               |

## 程式安置決策樹

<a id="diagram-02"></a>

```mermaid
flowchart TD
  START["新增構件"] --> Q0
  Q0("單一 Context 業務規則？") -->|是| A0["來源 Context 測試"]
  Q0 -->|否| Q1
  Q1("架構或依賴？") -->|是| A1["architecture/"]
  Q1 -->|否| Q2
  Q2("外部協定？") -->|是| A2["contract/"]
  Q2 -->|否| Q3
  Q3("跨域或資料一致性？") -->|是| A3["integration/ 或 firebase/"]
  Q3 -->|否| Q4
  Q4("關鍵跨系統旅程？") -->|是| A4["e2e/"]
  Q4 -->|否| Q5("瀏覽器特有行為或渲染？")
  Q5 -->|是| A5["browser/ 或 rich-menu-render/"]
  Q5 -->|否| END
  END["共用工具歸 support/"]
```

## 公開入口

[package.json](../package.json) 提供獨立驗收能力，依 [pnpm 指南](../docs/development/workflow/pnpm.md#驗收入口) 選測。

## 命名規範

Node 使用 .test.ts／.test.mjs；Playwright 及專項套件依 .spec.ts 與既有設定。案例命名描述操作、拒絕及可觀察結果。

## Node 測試分組

[純測試清冊](../scripts/verify/pure-tests.json) 只列無外部服務需求的已核對案例；其餘包含所有未分類案例，預設在隔離 Emulator 內執行。分類依真實 I/O 與傳遞依賴，而非目錄名稱。 靜態架構案例、程序內查詢與使用合成回應或自行管理 loopback 服務的契約驗收，若已確認不需 Emulator 或外部憑證，歸純 Node 組；這不改變其原有業務或技術責任。移動或重命名清冊中的檔案時同步修改清冊，不得降低斷言。完整驗收兩組各執行一次。Rich Menu 模擬發布已在純 Node 組執行，完整驗收最後只加跑瀏覽器渲染。

## 狀態與快取管理

隔離 Emulator、可重建 fixture；操作後重讀最終狀態，核對版本、筆數、事件與無副作用。Rules 使用對應 SDK 身分；Bundle 讀本輪建置。

## Mini App 帳戶與查詢

登入、Session、帳戶切換及查詢範圍從正式入口驗收；參見 [session.spec.ts](e2e/session.spec.ts) · [Account HTTP](integration/account-session.spec.ts)、[team-switcher.spec.ts](browser/team-switcher.spec.ts)、[line-identity.spec.ts](firebase/line-identity.spec.ts)。

## 錯誤處理

拒絕須斷言可觀察結果及資料原狀；不略過失敗、吞例外或刪除關鍵斷言。以可觀察就緒條件取代固定等待。

## 開發範例

依 [整合規則](integration/AGENTS.md) 驗收交易，依 `browser/AGENTS.md` 驗收正式旅程；[architecture.ts](architecture/architecture.ts) 與 [client-bundle.ts](integration/client-bundle.ts) 為既有檢查。

## 機械化驗收

| 檢查                                                              | 通過條件                                                                                                                                          |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| pnpm check:architecture（含 check:contracts）                     | 依賴、所有權及契約                                                                                                                                |
| pnpm test、pnpm test:integration                                  | 互斥且完整的 Node 測試分組，隔離組使用 Emulator                                                                                                   |
| pnpm test:playwright、pnpm verify:firebase、pnpm verify:rich-menu | 主套件（browser、e2e、正式 HTTP／RPC spec）、Firebase 與 Rich Menu 專項；選測見 [Playwright 指南](../docs/development/verification/playwright.md) |
| pnpm build；pnpm check:bundle；pnpm check:build-smoke             | 本輪產物及 Runtime 隔離                                                                                                                           |
| CI 完整回歸                                                       | 依驗收清單保留全部覆蓋及退出碼                                                                                                                    |

## 驗收

依 [pnpm](../docs/development/workflow/pnpm.md) 與 [Playwright](../docs/development/verification/playwright.md) 記錄通過、失敗、略過及環境；測試存在不等於已執行。

## Playwright 分類與遷移

主設定以原生 `testMatch` 發現 browser、e2e 與 integration 的 `.spec.ts`，不包含建置冒煙、Firebase 專項與 Rich Menu 渲染。`pnpm test:playwright` 執行三類完整主套件；依責任分別使用 `pnpm test:browser`、`pnpm test:e2e`、`pnpm test:api`。本機預設序列；CI 以 `pnpm test:playwright:isolated` 及 shared 的兩個互補檔案清單分片 在獨立 Runner 分組，三個 matrix Job 均成功才通過回歸；局部工作使用 Playwright 路徑或名稱選測。現有複合案例保留其斷言，待逐項證明替代證據後收斂，不將移檔視為完整語意重構。見 [Browser](browser/README.md) · [E2E](e2e/README.md)。

測試分流示例。已知案例可直接重現，並行問題需追查交易，未知順序可用合成事件探索。隔離失效時先停止存取。
