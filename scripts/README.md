# 開發與維運指令

管理 package.json 接入的生成、驗收及維運 CLI；保留原子命令、作用域、順序與退出碼。

繼承 [根層規則](../AGENTS.md) 與 [本目錄指引](AGENTS.md)。現行架構依 [architecture.md](../docs/development/architecture.md)，[V2](../docs/development/architecture-change-v2.md) 為目標，不因 README 自動生效。

## 目錄結構

```text
scripts/
├── AGENTS.md
├── README.md
├── check-firebase-emulators.ts
├── check-playwright.ts
├── line/
├── operation/
├── verify-browser.ts
└── verify-full.ts
```

以上為第一層目錄與正式檔案索引，不要求預建其他分類。

## 職責矩陣

| 構件 | 所有權 | 不負責 |
| --- | --- | --- |
| operation/ | Operation scaffold、契約及路由清冊 | 任意自製生成器 |
| line/ | Rich Menu 維運 | 產品業務政策 |
| verify-*.ts | 驗收組合 | 改寫斷言 |
| check-*.ts | 環境前置檢查 | 自動回退正式環境 |

## 靜態依賴

```mermaid
flowchart TD
  subgraph OWN["scripts/"]
    O["operation/"]
    L["line/"]
    V["verify-*.ts"]
    C["check-*.ts"]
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
| verify／check | 原生 CLI、既有測試及環境檢查 | 不吞掉非零退出 |

**MUST** 依根層及本目錄規則核對實際消費面；不得新增未授權依賴、權限或寫入。

## 內部構件分類

| 構件 | 安置規則 |
| --- | --- |
| 清冊及生成 | operation/ |
| LINE 維運 | line/ |
| 驗收組合 | verify-full.ts、verify-browser.ts |
| 前置環境檢查 | check-firebase-emulators.ts、check-playwright.ts |

## 程式安置決策樹

```mermaid
flowchart TD
  START["新增構件"] --> Q0
  Q0{"Operation 生成或清冊？"} -->|是| A0["operation/"]
  Q0 -->|否| Q1
  Q1{"LINE 維運？"} -->|是| A1["line/"]
  Q1 -->|否| Q2
  Q2{"驗收組合？"} -->|是| A2["verify-*.ts"]
  Q2 -->|否| Q3
  Q3{"前置檢查？"} -->|是| A3["check-*.ts"]
  Q3 -->|否| END
  END["定位 tests/、tools/ 或 src/"]
```

## 公開入口

以 [package.json](../package.json) 為權威，包括 pnpm docs:api、pnpm check:api-docs、pnpm scaffold:operation、pnpm check:contracts、pnpm verify:full、pnpm verify:browser、pnpm line:rich-menu。

## 命名規範

kebab-case；check-* 表達檢查，verify-* 表達驗收組合；由根目錄以 Node 24 或腳本宣告的 Bash 執行。

## 狀態與快取管理

使用本輪工作樹及產物；生成器限制寫入目標，check／dry-run 不寫入。記錄子程序順序、耗時、退出碼及失敗位置。

## Mini App 帳戶與查詢

不持有帳戶、Session 或查詢；LINE 維運遵守平台契約，Firebase 測試只使用隔離環境，正式授權經來源用例驗收。

## 錯誤處理

保留原始 stderr 及非零退出；verify-full.ts 依既有順序執行且失敗停止，不以推測性重試遮蔽根因。

## 開發範例

[API 路由表生成器](operation/operation-api-route-table.ts) 的 --check 在產物過期時失敗且不寫檔；[verify-full.ts](verify-full.ts) 保留既有 stages；[LINE Rich Menu](line/rich-menu.ts) 是維運入口。

## 機械化驗收

| 檢查 | 通過條件 |
| --- | --- |
| pnpm check:api-docs、pnpm check:contracts | 清冊與契約一致 |
| 生成器模式測試 | 預覽唯讀、寫入限定目標 |
| pnpm verify:full 或相符階段 | 順序、產物與退出碼 |
| pnpm typecheck、pnpm lint | 型別及靜態規則 |

## 驗收

依 [pnpm 指南](../docs/development/pnpm.md) 與根層規則選擇驗收；僅文件變更不宣告腳本測試通過。
