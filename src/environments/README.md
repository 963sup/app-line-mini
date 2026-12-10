# 環境設定層

Environments 集中解讀部署環境值、公開設定及必要值驗證，不持有業務政策或執行平台操作。依[現行架構](../../docs/development/architecture.md)與 [V2 目標架構](../../docs/development/architecture-change-v2.md)，維持 Browser / Shared / Server 邊界。

## 目錄結構

```text
environments/
├── client.browser.ts       # Vite 公開設定
├── line.ts                 # 公開 LINE 入口與 Channel 對應
├── required-env.server.ts  # 必填服務端設定
├── server.server.ts        # 服務端環境讀取與 Provider Key 檢查
├── AGENTS.md
└── README.md
```

維持既有四份 TypeScript 構件，不預建 config、secrets 或 provider 子目錄。部署值由環境注入，具名設定與可選覆寫見[環境範本](../../.env.example)。測試與 CLI 啟動設定由各自入口管理。

## 職責矩陣

| 構件 | 所有權 | 不負責 |
| --- | --- | --- |
| client.browser.ts | Vite 公開值、DEV、MODE | 私密憑證、Admin SDK |
| line.ts | 公開 Channel ID、LIFF ID 與入口解析 | 驗證 LINE 身分、平台請求 |
| server.server.ts | ServerKey、process.env 讀取、requiredProviderKey | SDK Client、業務操作 |
| required-env.server.ts | 必填環境值檢查 | 外部連線或設定服務 |

## 靜態依賴

```mermaid
flowchart TD
  subgraph CONSUMERS["指定技術消費者"]
    B["公開 Browser Adapter"]
    S["Server Adapter / Bootstrap"]
  end
  subgraph ENV["environments/"]
    subgraph PUBLIC["Browser / Shared"]
      C["client.browser.ts"]
      L["line.ts"]
    end
    subgraph SERVER["Server only"]
      R["required-env.server.ts"]
      E["server.server.ts"]
    end
  end
  subgraph PLATFORM["執行環境"]
    V["Vite import.meta.env"]
    P["Node process.env"]
  end
  B --> C
  B --> L
  S --> R
  S --> E
  S --> L
  R --> E
  C --> V
  E --> P
```

箭頭為主要依賴或平台環境讀取關係；不是 Runtime 呼叫順序或完整消費者清冊。subgraph 只表示隔離邊界。實際四份 TS 中，required-env.server.ts 匯入 server.server.ts；其餘使用各自平台能力或純公開常數。合法消費者依現行架構矩陣及具名規範，不因本圖擴權。

## 依賴白名單

| 匯入來源 | 允許 | 禁止 |
| --- | --- | --- |
| client.browser.ts | Vite 公開設定、Browser-safe 同層純構件 | Server-only 模組、process.env、私密憑證 |
| line.ts | 同層純公開設定與純解析 | Server-only 模組、業務模型、SDK、I/O |
| required-env.server.ts | server.server.ts、必要純驗證工具 | 業務層、平台操作 |
| server.server.ts | Node 環境與必要驗證工具 | 業務層、SDK Client、外部請求 |

Environments 不反向依賴 App、Routes、Bootstrap、Contexts、Infrastructure、Core 或 shadcn。只允許必要的平台環境讀取與驗證工具；新增依賴先核對現行規範。瀏覽器及共享公開模組不得間接匯入特權模組；型別引用仍遵守所有權與執行環境規範。不得在讀取配置時呼叫 LINE、Firebase、Google Maps 或其他服務。

## 內部構件分類

| 構件 | 安置 |
| --- | --- |
| 公開 Vite 設定 | client.browser.ts 的具名允許欄位 |
| 公開 LINE 入口與純解析 | line.ts |
| 服務端環境 Key 型別及讀取 | server.server.ts |
| 必填值檢查 | required-env.server.ts 或既有 requiredProviderKey |
| 平台專屬 Client / Credential Adapter | Infrastructure |
| 具體業務政策 | 來源 Context |

沿用既有接口，不新增重複的設定 registry、通用服務定位器或任意環境 dump。

## 程式安置決策樹

```mermaid
flowchart TD
  Q["新增設定或構件"] --> A{"部署環境值或公開入口設定？"}
  A -->|否| X["依實際責任選 Context / Infrastructure / App"]
  A -->|是| B{"允許公開至 Browser？"}
  B -->|是| C{"LINE 公開入口及 Channel 對應？"}
  C -->|是| L["line.ts"]
  C -->|否| V["client.browser.ts"]
  B -->|否| S["server.server.ts"]
  S --> D{"必填且需要缺值檢查？"}
  D -->|是| R["沿用 requiredEnv / requiredProviderKey"]
  D -->|否| O["沿用 serverEnv"]
```

不確定是否可公開時預設 Server-only；先核對平台文件與實際消費者。不要因前端需要某功能便將其服務端憑證變更為 VITE_ 值。

## 公開入口

| 檔案 | 現有匯出 | 用途 |
| --- | --- | --- |
| [client.browser.ts](client.browser.ts) | clientEnv | 具名公開設定 |
| [line.ts](line.ts) | lineEntries、LineEntry、resolveLineEntry | 公開入口映射與解析 |
| [server.server.ts](server.server.ts) | ServerKey、serverEnv、requiredProviderKey | 服務端環境值與必要 Provider Key |
| [required-env.server.ts](required-env.server.ts) | requiredEnv | 必填設定驗證 |

依實際消費者使用具名入口，不建立混合 Browser/Server 的根層 barrel。保留既有函式語意與缺值處理，不因文件統一而修改執行程式。

## 命名規範

沿用部署設定名稱與具名 ServerKey；公開 Vite 設定依 VITE_ 規則。檔案採 kebab-case，保留 .server.ts 與 .browser.ts 邊界，函式採 camelCase。新增名稱應表達平台、用途及必要範圍，避免同一語意多個 Key。同步核對部署設定、範例檔及實際消費者，不擅自改名。

## 設定狀態與執行環境管理

| 類別 | 來源與限制 |
| --- | --- |
| Vite 公開設定 | 建置／客戶端環境；可被使用者檢視 |
| Server-only 設定 | 部署環境注入；僅服務端存取 |
| LINE 公開入口 | line.ts 的既有具名映射；不是可信身分證明 |
| Emulator / 測試 | 由既有隔離環境及測試入口設定 |

設定不是業務狀態。不得在 Environments 管理 Session、使用者、交易或資料庫 Client；不自行引入全域可變設定快取。避免在不同入口重複解析相同設定。建置時與執行時的值依既有平台語意核對，不假定兩者可互換。

## LINE 公開設定與憑證隔離

LINE Channel ID、LIFF ID 是公開入口識別；不得視為已驗證 audience 或授權依據。服務端依既有 LINE Authentication 規則驗證憑證及允許的 Channel。Channel Secret、服務端 Access Token 與 Admin 憑證不得進入 VITE_、Browser Bundle、公開回應、日誌或 README。Firebase Web 公開設定、App Check Site Key 與 Google Maps Browser Key 依現有公開用途使用；公開 Key 仍應按平台支援限制用途、來源與配額，不能視為服務端授權。相關平台規則見 [LINE Integration](../infrastructure/integrations/line/AGENTS.md)。

## 錯誤處理

requiredEnv 與 requiredProviderKey 按既有實作拒絕缺少或空白的必要設定。可選設定保留 serverEnv 的既有語意，不以臨時假值隱藏缺值。錯誤應指出設定名稱與問題，不輸出設定值或憑證；技術操作錯誤由實際 Adapter 處理。既有行為不得因統一文件而改變。

## 開發範例

| 需求 | 安置 |
| --- | --- |
| 新增公開 Firebase Web 設定 | client.browser.ts，核對公開允許欄位 |
| 新增服務端 Provider 憑證 | server.server.ts 的具名 Key，沿用必要值驗證 |
| 調整 MINI App 公開 LIFF 入口 | line.ts，核對 Channel 對應及現有登入流程 |
| LINE Token 驗證與 SDK Client | LINE Integration |
| 測試 Emulator 啟動參數 | 既有測試或 CLI 入口 |
| 資源存取政策 | 來源 Context / IAM |

只記錄設定名稱、用途、公開性與消費者，不記錄真實憑證值。

## 機械化驗收

| 檢查 | 通過條件 |
| --- | --- |
| pnpm check:architecture | 無反向依賴、越界環境匯入或循環 |
| pnpm typecheck | 具名 Key、公開入口及消費者型別一致 |
| 缺值及空白測試 | 必填設定按既有行為拒絕，錯誤不洩露值 |
| pnpm build、pnpm check:bundle | 正式 Browser Bundle 不含服務端模組及私密設定 |
| 隔離環境驗收 | Emulator 與正式環境依各自配置接線，不混用資料與憑證 |
| 受影響平台測試 | LINE 入口、Channel 對應及必要平台配置維持相容 |

新增目標規則須核對現有檢查器覆蓋。AST 不足以證明憑證隔離；另需檢查正式 Bundle、公開回應及部署設定，測試使用隔離設定或替身。

## 驗收

依 [pnpm 驗收指南](../../docs/development/pnpm.md#驗收入口) 選架構與型別檢查；新增瀏覽器可達設定時執行 pnpm build、pnpm check:bundle，按變更驗證缺值、Emulator 模式及正式入口。必要時 pnpm verify。文件更新不代表上述檢查已執行。
