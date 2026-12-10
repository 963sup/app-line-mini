# 全庫驗收測試

驗證正式入口、跨域、平台、架構及瀏覽器；純單一 Context 業務測試跟隨來源。

繼承 [根層規則](../AGENTS.md) 與 [本目錄指引](AGENTS.md)。現行架構依 [architecture.md](../docs/development/architecture.md)，[V2](../docs/development/architecture-change-v2.md) 為目標，不因 README 自動生效。

## 目錄結構

```text
tests/
├── AGENTS.md
├── README.md
├── architecture/
├── browser/
├── contract/
├── firebase/
├── integration/
├── rich-menu-publish.test.ts
├── rich-menu-render/
├── support/
└── workspace-query-scopes.test.ts
```

以上為第一層目錄與正式檔案索引，不要求預建其他分類。

## 職責矩陣

| 構件 | 所有權 | 不負責 |
| --- | --- | --- |
| architecture/ | AST、契約與所有權 | 取代 Runtime 驗收 |
| contract/ | 外部與傳輸協定 | 宣告真實平台已驗收 |
| integration/ | 跨域、交易、事件及 Bundle | 以 mock 代替授權證據 |
| browser/ | 正式使用者旅程 | 繞過待測入口 |
| firebase/ | Firebase 專項 | 正式資料測試 |
| rich-menu-render/ | 選單渲染 | 發布成功證據 |
| support/ | 測試工具 | 產品用例 |
| 具名根層案例 | 既有專項測試 | 無責任雜物 |

## 靜態依賴

```mermaid
flowchart TD
  subgraph OWN["tests/"]
    A["architecture/"]
    C["contract/"]
    I["integration/"]
    B["browser/"]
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
  F --> S
  R --> PW
  S --> M
  S --> E
  B -->|正式頁面| SRC
  B --> PW
```

圖為測試依賴、分析目標與執行介面摘要。正式 Runtime 不得反向依賴測試工具；開發模式接線依既有隔離規則。

## 依賴白名單

| 來源 | 允許依賴 | 禁止或限制 |
| --- | --- | --- |
| architecture/ | 原始碼、AST、契約及設定 | 不藉修改白名單掩蓋缺陷 |
| contract/ | 公開協定、必要 SDK、fixture | 模擬不等同真實平台 |
| integration/、firebase/ | 正式入口、support、Emulator | Admin 成功不能代替 Rules |
| browser/、rich-menu-render/ | Playwright、正式畫面與隔離服務 | 不得繞過待測操作 |
| support/ | 測試工具及 mocks | 不承擔業務政策 |

## 內部構件分類

| 構件 | 安置規則 |
| --- | --- |
| .test.ts／.test.mjs | Node；依來源責任安置 |
| .spec.ts | 依各 runner 設定選檔 |
| 共用測試工具 | support/ |
| 種子、fixture | mocks/ |

## 程式安置決策樹

```mermaid
flowchart TD
  START["新增構件"] --> Q0
  Q0{"單一 Context 業務規則？"} -->|是| A0["來源 Context 測試"]
  Q0 -->|否| Q1
  Q1{"架構或依賴？"} -->|是| A1["architecture/"]
  Q1 -->|否| Q2
  Q2{"外部協定？"} -->|是| A2["contract/"]
  Q2 -->|否| Q3
  Q3{"跨域或資料一致性？"} -->|是| A3["integration/ 或 firebase/"]
  Q3 -->|否| Q4
  Q4{"使用者旅程或渲染？"} -->|是| A4["browser/ 或 rich-menu-render/"]
  Q4 -->|否| END
  END["共用工具歸 support/"]
```

## 公開入口

[package.json](../package.json) 的 pnpm check、pnpm test、pnpm test:integration、pnpm test:e2e、pnpm build、pnpm verify 為主要入口；check:architecture、verify:browser、verify:firebase、check:bundle、verify:rich-menu 等原子／專項命令保留。

## 命名規範

Node 使用 .test.ts／.test.mjs；Playwright 及專項套件依 .spec.ts 與既有設定。案例命名描述操作、拒絕及可觀察結果。

## Node 測試分組

[純測試清冊](../scripts/verify/pure-tests.json) 只列無外部服務需求的已核對案例；其餘包含所有未分類案例，預設在隔離 Emulator 內執行。分類依真實 I/O 與傳遞依賴，而非目錄名稱。移動或重命名清冊中的檔案時同步修改清冊，不得降低斷言。完整驗收兩組各執行一次。Rich Menu 模擬發布已在純 Node 組執行，完整驗收最後只加跑瀏覽器渲染。

## 狀態與快取管理

隔離 Emulator、可重建 fixture；操作後重讀最終狀態，核對版本、筆數、事件與無副作用。Rules 使用對應 SDK 身分；Bundle 讀本輪建置。

## Mini App 帳戶與查詢

登入、Session、帳戶切換及查詢範圍從正式入口驗收；參見 [session.spec.ts](browser/session.spec.ts)、[team-switcher.spec.ts](browser/team-switcher.spec.ts)、[line-identity.spec.ts](firebase/line-identity.spec.ts)。

## 錯誤處理

拒絕須斷言可觀察結果及資料原狀；不略過失敗、吞例外或刪除關鍵斷言。以可觀察就緒條件取代固定等待。

## 開發範例

依 [整合規則](integration/AGENTS.md) 驗收交易，依 [瀏覽器規則](browser/AGENTS.md) 驗收正式旅程；[architecture.ts](architecture/architecture.ts) 與 [client-bundle.ts](integration/client-bundle.ts) 為既有檢查。

## 機械化驗收

| 檢查 | 通過條件 |
| --- | --- |
| pnpm check:architecture（含 check:contracts） | 依賴、所有權及契約 |
| pnpm test、pnpm test:integration | 互斥且完整的 Node 測試分組，隔離組使用 Emulator |
| pnpm test:e2e、pnpm verify:firebase、pnpm verify:rich-menu | 主瀏覽器、Firebase 與 Rich Menu 專項；選測見 [Playwright 指南](../docs/development/playwright.md) |
| pnpm build；pnpm check:bundle；pnpm check:build-smoke | 本輪產物及 Runtime 隔離 |
| pnpm verify | 完整階段及退出碼 |

## 驗收

依 [pnpm](../docs/development/pnpm.md) 與 [Playwright](../docs/development/playwright.md) 記錄通過、失敗、略過及環境；測試存在不等於已執行。
