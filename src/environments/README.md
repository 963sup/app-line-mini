# 環境設定層

Environments 集中解讀部署環境值、公開設定及必要值驗證。從下方入口定位 Browser、Shared 與 Server 的設定。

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

| 構件                   | 所有權                                           | 不負責                   |
| ---------------------- | ------------------------------------------------ | ------------------------ |
| client.browser.ts      | Vite 公開值、DEV、MODE                           | 私密憑證、Admin SDK      |
| line.ts                | 公開 Channel ID、LIFF ID 與入口解析              | 驗證 LINE 身分、平台請求 |
| server.server.ts       | ServerKey、process.env 讀取、requiredProviderKey | SDK Client、業務操作     |
| required-env.server.ts | 必填環境值檢查                                   | 外部連線或設定服務       |

## 靜態依賴

依 [現行靜態依賴矩陣](../../docs/development/architecture.md#靜態依賴)、`AGENTS.md` 與 [架構檢查說明](../../docs/development/ast.md) 核對。從使用者可見設定追到 [client.browser.ts](client.browser.ts) 與 [line.ts](line.ts)。服務端依消費者用途追到 [server.server.ts](server.server.ts) 或 [required-env.server.ts](required-env.server.ts)。

## 內部構件分類

| 構件                                 | 安置                                              |
| ------------------------------------ | ------------------------------------------------- |
| 公開 Vite 設定                       | client.browser.ts 的具名允許欄位                  |
| 公開 LINE 入口與純解析               | line.ts                                           |
| 服務端環境 Key 型別及讀取            | server.server.ts                                  |
| 必填值檢查                           | required-env.server.ts 或既有 requiredProviderKey |
| 平台專屬 Client / Credential Adapter | Infrastructure                                    |
| 具體業務政策                         | 來源 Context                                      |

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

| 檔案                                             | 現有匯出                                  | 用途                            |
| ------------------------------------------------ | ----------------------------------------- | ------------------------------- |
| [client.browser.ts](client.browser.ts)           | clientEnv                                 | 具名公開設定                    |
| [line.ts](line.ts)                               | lineEntries、LineEntry、resolveLineEntry  | 公開入口映射與解析              |
| [server.server.ts](server.server.ts)             | ServerKey、serverEnv、requiredProviderKey | 服務端環境值與必要 Provider Key |
| [required-env.server.ts](required-env.server.ts) | requiredEnv                               | 必填設定驗證                    |

依實際消費者使用具名入口，不建立混合 Browser/Server 的根層 barrel。`serverEnv` 保留原始值，可回傳 `undefined`。`requiredEnv` 與 `requiredProviderKey` 修剪空白並拒絕缺值。前者在錯誤中標出設定名稱，後者回傳通用的「服務未設定」錯誤。

## 命名規範

沿用部署設定名稱與具名 ServerKey；公開 Vite 設定依 VITE_ 規則。檔案採 kebab-case，保留 .server.ts 與 .browser.ts 邊界，函式採 camelCase。新增名稱應表達平台、用途及必要範圍，避免同一語意多個 Key。同步核對部署設定、範例檔及實際消費者，不擅自改名。

## 設定狀態與執行環境管理

| 類別             | 來源與限制                               |
| ---------------- | ---------------------------------------- |
| Vite 公開設定    | 建置／客戶端環境；可被使用者檢視         |
| Server-only 設定 | 部署環境注入；僅服務端存取               |
| LINE 公開入口    | line.ts 的既有具名映射；不是可信身分證明 |
| Emulator / 測試  | 由既有隔離環境及測試入口設定             |

設定不是業務狀態。不得在 Environments 管理 Session、使用者、交易或資料庫 Client；不自行引入全域可變設定快取。避免在不同入口重複解析相同設定。建置時與執行時的值依既有平台語意核對，不假定兩者可互換。

## LINE 公開設定與憑證隔離

LINE Channel ID、LIFF ID 是公開入口識別；不得視為已驗證 audience 或授權依據。服務端依既有 LINE Authentication 規則驗證憑證及允許的 Channel。Channel Secret、服務端 Access Token 與 Admin 憑證不得進入 VITE_、Browser Bundle、公開回應、日誌或 README。Firebase Web 公開設定、App Check Site Key 與 Google Maps Browser Key 依現有公開用途使用；公開 Key 仍應按平台支援限制用途、來源與配額，不能視為服務端授權。相關平台規則見 `../infrastructure/integrations/line/AGENTS.md`。

## 開發範例

| 需求                         | 安置                                        |
| ---------------------------- | ------------------------------------------- |
| 新增公開 Firebase Web 設定   | client.browser.ts，核對公開允許欄位         |
| 新增服務端 Provider 憑證     | server.server.ts 的具名 Key，沿用必要值驗證 |
| 調整 MINI App 公開 LIFF 入口 | line.ts，核對 Channel 對應及現有登入流程    |
| LINE Token 驗證與 SDK Client | LINE Integration                            |
| 測試 Emulator 啟動參數       | 既有測試或 CLI 入口                         |
| 資源存取政策                 | 來源 Context / IAM                          |

只記錄設定名稱、用途、公開性與消費者，不記錄真實憑證值。

## 驗收

依受影響設定核對缺值、空白與公開欄位。若改動瀏覽器可達設定，正式 Build 後檢查 Bundle 與公開輸出。部署設定改動另核對適用環境及平台入口。

共同命令與選測範圍見 [pnpm 驗收指南](../../docs/development/pnpm.md#驗收入口)。
