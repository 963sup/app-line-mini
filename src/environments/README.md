# 環境設定層

## 路徑責任總覽

前後端設定分開；本機環境、模擬器與正式部署不得混用。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["環境設定"]
    Root --> N1["client.browser.ts · 公開 Client 設定"]
    Root --> N2["line.ts · 具名 LINE entry"]
    Root --> N3["server.server.ts · Server keys 與 Provider"]
    Root --> N4["required-env.server.ts · 服務端必填環境"]
```

Environments 集中解讀部署環境值、公開設定及必要值驗證。從下方入口定位 Browser、Shared 與 Server 的設定。

依公開與特權邊界配置設定。部署值由環境注入，具名設定與可選覆寫見[環境範本](../../.env.example)。測試與 CLI 啟動設定由各自入口管理。

## 職責矩陣

| 構件                   | 所有權                                           | 不負責                   |
| ---------------------- | ------------------------------------------------ | ------------------------ |
| client.browser.ts      | Vite 公開值、DEV、MODE                           | 私密憑證、Admin SDK      |
| line.ts                | 公開 Channel ID、LIFF ID 與入口解析              | 驗證 LINE 身分、平台請求 |
| server.server.ts       | ServerKey、process.env 讀取、requiredProviderKey | SDK Client、業務操作     |
| required-env.server.ts | 必填環境值檢查                                   | 外部連線或設定服務       |

## 靜態依賴

依 [跨邊界依賴矩陣](../../docs/development/architecture.md#跨邊界依賴矩陣)、`AGENTS.md` 與 [架構檢查說明](../../docs/development/verification/ast.md) 核對。從使用者可見設定追到 [client.browser.ts](client.browser.ts) 與 [line.ts](line.ts)。服務端依消費者用途追到 [server.server.ts](server.server.ts) 或 [required-env.server.ts](required-env.server.ts)。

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

- 新增設定或構件 → 部署環境值或公開入口設定？；部署環境值或公開入口設定？ （否）→ 依實際責任選 Context / Infrastructure / App；部署環境值或公開入口設定？ （是）→ 允許公開至 Browser？。
- 允許公開至 Browser？ （是）→ LINE 公開入口及 Channel 對應？；LINE 公開入口及 Channel 對應？ （是）→ line.ts；LINE 公開入口及 Channel 對應？ （否）→ client.browser.ts。
- 允許公開至 Browser？ （否）→ server.server.ts；server.server.ts → 必填且需要缺值檢查？；必填且需要缺值檢查？ （是）→ 沿用 requiredEnv / requiredProviderKey。
- 必填且需要缺值檢查？ （否）→ 沿用 serverEnv。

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

[隔離驗收](../../docs/development/integrations/firebase.md)使用同一個 demo 專案。連線指向本機模擬服務，圖中未列正式部署。

隔離主機的本機 Vite 應用以合成身分及測試值連接同一 demo-app-line-mini 的 Auth、Firestore、Storage Emulator；不連正式環境。

<a id="architecture"></a>

## 架構與責任

### 責任與依賴

瀏覽器設定 → 讀取 Vite 公開值；LINE 設定 → 解析入口；服務端 → 讀取具名 Key；讀取具名 Key → 必要值驗證。

[瀏覽器設定](client.browser.ts) · [LINE 設定](line.ts) · [服務端](server.server.ts) · [必要值驗證](required-env.server.ts)

[本層職責矩陣](README.md) · [跨層依賴](../../docs/development/architecture.md) · [設計取捨](#spec-設計決策)

<a id="spec"></a>

## 驗收規格

### 使用需求

部署人員能設定 LINE 公開入口，瀏覽器只取得公開值，服務端能辨識缺少的必要設定。 範圍見[本層責任](#architecture)。

### 驗收案例

依[驗收指南](../../docs/development/workflow/pnpm.md)選擇適用入口。

設定用途 （公開 LINE 入口）→ 瀏覽器讀取公開值，核對 Channel 與 LIFF ID；設定用途 （必要 Provider Key）→ 伺服器已設定？；伺服器已設定？ （是）→ 僅供伺服器使用；伺服器已設定？ （否）→ 缺值檢查失敗，診斷遮蔽憑證內容。

### 延伸驗證

以合成的服務端標記檢查正式瀏覽器產物與公開輸出，確認標記未外洩。

<a id="spec-設計決策"></a>

### 設計決策

VITE_ 欄位對瀏覽器可見。公開 Channel ID 與 LIFF ID 用於定位入口，身分驗證由 LINE Integration 負責。

<a id="spec-圖解"></a>

### 圖解

Firebase Client 的 Auth、Firestore、Storage 分別處理登入、資料及物件；直接存取仍受各自契約和規則限制。

Firebase Client 分別使用 Auth、Firestore 與 Storage；開放能力及資料路徑仍依來源契約與 Security Rules。

## 施工順序

### 變更時的建議順序

對照環境範本盤點設定名稱、部署範圍與消費者 → 依公開性選擇讀取入口，用合成值檢查缺值與空白；依公開性選擇讀取入口，用合成值檢查缺值與空白 → 依驗收案例對照變更前後結果；依驗收案例對照變更前後結果 （未覆蓋條件）→ 記入核對清單。

[環境範本](../../.env.example) · [驗收案例](#spec) · [核對清單](#todo)

<a id="todo"></a>

## 待核對

### 後續變更時核對

- [ ] 以合成的服務端標記檢查正式瀏覽器產物與公開輸出，確認標記未外洩。
- [ ] 依[驗收案例](#spec)記錄「要求必要的 Provider Key 但未提供」的重現步驟、實際結果與證據位置。
