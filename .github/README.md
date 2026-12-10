# GitHub 專案設定

管理 GitHub Actions 自動化及經授權的發布；業務能力與發布實作仍由來源程式及既有 CLI 持有。

繼承 [根層規則](../AGENTS.md) 與 [本目錄指引](AGENTS.md)。現行架構依 [architecture.md](../docs/development/architecture.md)，[V2](../docs/development/architecture-change-v2.md) 為目標，不因 README 自動生效。

## 目錄結構

```text
.github/
├── AGENTS.md
├── README.md
└── workflows/
```

以上為第一層目錄與正式檔案索引，不要求預建其他分類。

## 職責矩陣

| 構件 | 所有權 | 不負責 |
| --- | --- | --- |
| workflows/ | GitHub 事件、job、權限及環境 | 產品用例與發布實作 |
| rich-menu.yml | 既有 Rich Menu 渲染與發布接線 | 重建驗收 CLI |

## 靜態依賴

```mermaid
flowchart TD
  subgraph OWN[".github/"]
    W["workflows/rich-menu.yml"]
  end
  subgraph DEP["來源與消費者"]
    P["package.json"]
    S["scripts/line/rich-menu.ts"]
    T["tests/"]
    G["GitHub / LINE 發布契約"]
  end
  W -->|命令引用| P
  P -->|CLI 入口| S
  P -->|驗收命令| T
  W -->|契約| G
```

箭頭是命令與配置引用，不是 TypeScript import；job 順序、觸發、permissions 與 environment 以 YAML 為準。

## 依賴白名單

| 來源 | 允許依賴 | 禁止或限制 |
| --- | --- | --- |
| workflow | GitHub Actions、既有 CLI、平台契約 | 禁止重複產品邏輯 |
| 發布 job | 核准的分支、SHA、環境及前置驗收 | 未受信任 PR 不得取得正式憑證或發布權限 |

**MUST** 依根層及本目錄規則核對實際消費面；不得新增未授權依賴、權限或寫入。

## 內部構件分類

| 構件 | 安置規則 |
| --- | --- |
| workflow YAML | workflows/；觸發及 job 編排 |
| 發布命令 | scripts/line/ |
| 驗收邏輯 | tests/ 或既有 scripts/ |

## 程式安置決策樹

```mermaid
flowchart TD
  START["新增構件"] --> Q0
  Q0{"GitHub 觸發或 job？"} -->|是| A0["workflows/"]
  Q0 -->|否| Q1
  Q1{"發布實作？"} -->|是| A1["scripts/line/"]
  Q1 -->|否| Q2
  Q2{"驗收案例？"} -->|是| A2["tests/"]
  Q2 -->|否| END
  END["定位既有來源，不新增無需求設定"]
```

## 公開入口

以 workflow events、workflow_dispatch inputs、jobs 與已登記 CLI 為公開入口。[rich-menu.yml](workflows/rich-menu.yml) 的 work 分支、render／publish 及 needs 依實際 YAML 核對。

## 命名規範

檔名採 kebab-case，job、step 名稱描述具體交付；保留既有 workflow 識別及引用。

## 狀態與快取管理

runner 快取、artifact 與工作區不是業務事實；需對應本輪 SHA 與環境，不得以快取替代驗收。不得保存憑證至日誌或產物。

## Mini App 帳戶與查詢

本層不管理 Mini App 帳戶與查詢；Rich Menu 僅依平台發布契約處理選單，Account／IAM 及 Firebase Rules 仍是授權來源。

## 錯誤處理

保留 job 與 step 原始失敗，前置驗收失敗不得繼續發布；不吞錯或擴大權限。

## 開發範例

現行 [Rich Menu Workflow](workflows/rich-menu.yml) 使用 pnpm line:rich-menu 的 render-native、publish-native 子命令。修改觸發須核對分支及檔案範圍。

## 機械化驗收

| 檢查 | 通過條件 |
| --- | --- |
| [GitHub 指南](../docs/development/github.md) 與 YAML | 事件、權限、分支、命令與前置條件正確 |
| 指定 SHA 的 workflow run | 工作及產物可追溯 |
| 另行授權的正式發布回讀 | 平台結果與目標一致 |

## 驗收

依 [workflows/AGENTS.md](workflows/AGENTS.md) 核對引用及執行結果；文件整理不等同正式發布驗收。
