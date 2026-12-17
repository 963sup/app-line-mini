# GitHub 專案設定

版本控制內的 GitHub Actions 包含 [Verification](workflows/verification.yml) 與 [Production Rich Menu](workflows/rich-menu.yml)。Verification 在推送至 `work`、以 `work` 為目標的非 Draft PR 開啟、重開、更新、轉為 Ready for Review 或手動觸發時執行完整回歸，不使用正式憑證；日常本機開發不執行全套。一般程式驗收依 [pnpm 驗收入口](../docs/development/workflow/pnpm.md#驗收入口) 選測；PR 的外部檢查及部署預覽依 GitHub 上對應 SHA 的記錄核對。

繼承 `../AGENTS.md` 與 `AGENTS.md`。現行架構依 [architecture.md](../docs/development/architecture.md)。

## 職責矩陣

| 構件             | 所有權                        | 不負責             |
| ---------------- | ----------------------------- | ------------------ |
| workflows/       | GitHub 事件、job、權限及環境  | 產品用例與發布實作 |
| verification.yml | 獨立驗收 Job 與完整回歸 Gate  | 正式發布           |
| rich-menu.yml    | 既有 Rich Menu 渲染與發布接線 | 重建驗收 CLI       |

[Chromium 安裝步驟](actions/install-chromium/action.yml)供瀏覽器驗收共用。兩個 shared 分片使用同一份[測試清單](playwright-shared-2.txt)做互補選取。

## 靜態依賴

<a id="diagram-01"></a>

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

| 來源     | 允許依賴                           | 禁止或限制                             |
| -------- | ---------------------------------- | -------------------------------------- |
| workflow | GitHub Actions、既有 CLI、平台契約 | 禁止重複產品邏輯                       |
| 發布 job | 核准的分支、SHA、環境及前置驗收    | 未受信任 PR 不得取得正式憑證或發布權限 |

## 內部構件分類

| 構件          | 安置規則                    |
| ------------- | --------------------------- |
| workflow YAML | workflows/；觸發及 job 編排 |
| 發布命令      | scripts/line/               |
| 驗收邏輯      | tests/ 或既有 scripts/      |

## 程式安置決策樹

<a id="diagram-02"></a>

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

- `work` 的每次 push 先判斷本次驗證差異與上次成功 LINE publish 的 SHA；最近 50 個成功 workflow 中只採用 publish job 確實成功的版本，不能以 render-only 成功充當已發布。無基準時進行一次有界對帳。尚未發布的原生差異在後續 push 保留發布義務，無關變更且已收斂時不發布。
- 完整 checkout 只包含可達歷史。若推送前版本或上次確實發布的版本已脫離分支歷史，僅從 origin 補抓該筆完整 SHA 並確認物件可讀。無法取得既知基準時停止比對與發布，不能改用目前版本或推定從未發布。
- [發布輸入判定](../scripts/line/rich-menu-release-inputs.mjs) 保留原生發布及專項驗證的獨立範圍；有發布義務必須驗證同一 SHA。手動 `workflow_dispatch` 預設只驗證，明確 `publish=true` 可重發。
- `publish` 僅在可信 `work`、驗收成功且正式部署狀態確認同一 SHA 後，在原 `production` 環境依現行 Publisher 對帳並清理。等待有界；若工作分支已推進、部署失敗或逾時，禁止發布舊版本。後續 push 或手動重試沿用已成功發布的基準。
- 工作流程保留 `contents: read`；render 另讀取自己的 Actions 歷史，publish 另讀取 Vercel commit status。LINE 權杖只在實際發布步驟注入，不提供給驗證與 PR。Vercel work 正式分支及 `96sup/app-line-mini` 狀態來源須維持現行接線。

Vercel 的建置和排程配置由 [vercel.json](../vercel.json) 維護。

## 命名規範

檔名採 kebab-case，job、step 名稱描述具體交付；保留既有 workflow 識別及引用。

## 狀態與快取管理

Draft PR 的事件仍建立 workflow run，但略過全部實質驗收 Job；regression 明確未通過，不把跳過視為成功。轉回 Draft 取消同一 PR 尚在執行的驗收，轉為 Ready for Review 或 Ready PR 更新則啟動完整回歸。手動觸發保留完整回歸入口。合併前須核對當前候選版本的 regression 成功；GitHub 分支規則應要求 PR 與 regression 必要檢查，實際生效狀態以 Repository Settings 為準。

Verification 將獨立驗收分為 static、build、integration、firebase、e2e、rich-menu；static 先檢查格式及其他低成本驗收；build、integration、firebase、rich-menu 以 static 為低成本前置閘門；耗時最長的 e2e 不讀取 static 產物，與 static 同時啟動並沿用相同 Draft 排除條件。這可縮短關鍵路徑，但 static 失敗時 e2e 仍可能消耗 Runner 時間。regression 必須確認全部成功（包括未因前置失敗而跳過）。Build、typecheck、bundle 與 preview 保留同一工作區及本輪產物。pnpm Store、Chromium 與 Emulator 下載檔可跨執行快取，不保存測試資料或歷史成功結果。

CI 的 `e2e` matrix Job（保留既有檢查識別，實際為主 Playwright 套件）在三個獨立 Runner 執行 `pnpm test:playwright:isolated`（2 workers、fully parallel）及 shared 的原生 `--test-list-invert`、`--test-list`（各 1 worker），每個 Runner 各自啟動 Emulator、Vite 與 Simulator。只有經獨立 Actor／私有資源及重複並行驗收的案例可標記；共享種子、Demo 或全域狀態仍保持序列。isolated 與 shared 互斥且完整，shared 兩個檔案級分片亦互斥且完整；regression Gate 等待三個 matrix Job 全部成功。本機 `pnpm test:playwright` 執行完整主套件且預設單 Worker；`test:e2e` 僅選取端到端旅程。完整回歸仍涵蓋全部既有命令，未證明依賴閉包完整前不得以變更選測取代 CI 全量驗收。

runner 快取、artifact 與工作區不是業務事實；需對應本輪 SHA 與環境，不得以快取替代驗收。不得保存憑證至日誌或產物。

## Mini App 帳戶與查詢

本層不管理 Mini App 帳戶與查詢；Rich Menu 僅依平台發布契約處理選單，Account／IAM 及 Firebase Rules 仍是授權來源。

## 錯誤處理

保留 job 與 step 原始失敗，前置驗收失敗不得繼續發布；不吞錯或擴大權限。

## 開發範例

在本機執行 `pnpm verify:rich-menu`，涵蓋模擬發布與瀏覽器渲染。正式發布驗收需對照指定 SHA 的 GitHub run，並以指定 LINE Channel 的選單與 Alias 回讀確認結果。[LINE 指南](../docs/development/integrations/line/README.md#rich-menu)

## 機械化驗收

| 檢查                                                          | 通過條件                             |
| ------------------------------------------------------------- | ------------------------------------ |
| [GitHub 指南](../docs/development/workflow/github.md) 與 YAML | 事件、權限、分支、命令與前置條件正確 |
| 指定 SHA 的 workflow run                                      | 工作及產物可追溯                     |
| 另行授權的正式發布回讀                                        | 平台結果與目標一致                   |

## 驗收

依 `AGENTS.md` 核對觸發、權限、先行驗收及實際執行結果。

CI 的 E2E 額外保存 Vite 本機依賴預編譯快取，使用完整輸入雜湊，並於 Job Summary 列出 Playwright 耗時、各檔案累計測試時間及最慢案例；不以技術快取取代驗收。
