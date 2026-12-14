# 應用呈現層

`pages/` 組合完整頁面，`layouts/` 管理共用版型，`features/` 提供領域能力，`widgets/` 組合跨領域 UI，`workflows/` 編排使用者旅程，[feedback/](feedback/README.md) 維護共用操作回饋、錯誤呈現及通知提示，`styles/` 維護全域樣式。頁面路由入口在 [routes](routes/README.md)，HTTP／RPC 入口在 [傳輸 Routes](../routes/README.md)，伺服器接線在 [bootstrap](../bootstrap/README.md)。[現行架構](../../docs/development/architecture.md)

## 目錄結構

維持既有責任目錄，另有跨頁語言呈現入口 `i18n/`。以下為依責任選擇的安置模板，不是要求立即建立目錄或搬移現有實作。

```text
app/
├── routes/           # URL、Loader、BeforeLoad、導航接線
├── features/<context>/<capability>/
│   ├── components/    # 領域 UI
│   ├── hooks/         # 互動與訂閱生命週期
│   ├── queries/       # 查詢與快取契約
│   ├── mutations/     # 操作提交與快取協調
│   ├── forms/         # 表單及輸入狀態
│   ├── models/        # UI 專屬模型與轉換
│   └── index.ts       # 按需提供公開入口
├── i18n/             # Locale、編譯翻譯與格式化（不持有業務事實）
├── feedback/         # 共用錯誤及操作回饋
├── layouts/<scope>/  # 共用畫面框架
├── pages/<resource>/ # 完整頁面
├── styles/           # 全域樣式及 Design Tokens
├── widgets/<capability>/
└── workflows/<journey>/
    ├── components/
    ├── hooks/
    ├── steps/
    ├── state/
    └── index.ts
```

直接 Tools 的查詢、異動、表單及查詢鍵由來源 Feature 持有，例如 [Project 待辦](features/project/task/index.ts)。[Tools Workflow](workflows/tools/index.ts) 協調帳戶與儲存庫選擇、Repository 收據選取插槽，以及群聊與直接清單的交互重讀。

現行 Feature 也包含 `rich-menu/` 與 `tools/` 等具名平台工具能力，不要求為它們新增 Bounded Context。現有 `feedback/failure-text.ts` 和 `styles/globals.css` 足以表達目前責任時不再拆分。子目錄僅在多個構件有清楚共同責任時建立；優先延續來源能力現有檔案與命名。

## 職責矩陣

| 目錄      | 所有權                                          | 不負責                                                      |
| --------- | ----------------------------------------------- | ----------------------------------------------------------- |
| routes    | 頁面 URL、Path/Search、Loader、BeforeLoad、導航接線 | 業務政策、表單異動、直接平台資料讀寫 |
| features  | 來源領域能力、UI、表單、查詢、異動、草稿及訂閱  | 跨域流程、業務授權及持久化不變量                            |
| feedback  | 共用操作回饋、錯誤呈現、通知提示及其呈現規則    | 業務錯誤語意、成功條件、重試政策、Router 錯誤邊界、領域狀態 |
| layouts   | 共用外框、側欄、內容槽、響應式及作用域 Provider | 頁面專屬內容、直接資料讀寫                                  |
| pages     | 完整畫面、頁面專用組合及排列                    | Route 宣告、loader、直接資料讀寫                            |
| styles    | 全域 CSS、主題、Design Tokens                   | 功能專屬 CSS、業務狀態                                      |
| widgets   | 跨域能力的顯示組合、事件接線、插槽              | 多步異動順序、直接 RPC 或平台操作                           |
| workflows | 跨域步驟、局部成功、重送、跨域快取協調          | 伺服器業務不變量、直接 RPC 或平台操作                       |

## 靜態依賴

依 [現行靜態依賴矩陣](../../docs/development/architecture.md#靜態依賴)、`AGENTS.md` 與 [架構檢查說明](../../docs/development/ast.md) 核對。從頁面組合追到具名 Layout、Widget、Workflow 或 Feature。查遠端資料時，從來源 Feature 追到查詢 RPC 或公開瀏覽器 Adapter。

## 內部構件分類

| 構件          | 安置規則                                                       |
| ------------- | -------------------------------------------------------------- |
| components    | 隨實際擁有畫面責任的 Feature、Widget、Workflow、Page 或 Layout |
| hooks         | 隨擁有互動、訂閱或流程生命週期的能力                           |
| queries       | 來源 Feature；查詢選項、Query Keys、資料讀取                   |
| mutations     | 來源 Feature；具名操作、提交狀態、來源快取失效                 |
| forms         | 來源 Feature；旅程專屬表單可留在 Workflow                      |
| models        | UI 專屬 View Model 與轉換；不重新定義 Domain Model             |
| steps / state | Workflow 專屬跨域步驟、局部成功及恢復狀態                      |

優先使用既有具名檔案，例如 `query-keys.ts`、`use-*.ts`，而非為單一檔案建立空泛分類目錄。通用無業務語意的互動原語歸 shadcn；不在 app 根層新增 components、hooks、services、utils、lib、store 或 types 作為無所有權的收納目錄。

## 程式安置決策樹

```mermaid
flowchart TD
  Q["新增構件"] --> A{"伺服器業務政策或持久化不變量？"}
  A -->|是| CT["來源 Context"]
  A -->|否| B{"路由、URL 或 loader？"}
  B -->|是| RT["app/routes/"]
  B -->|否| C{"全域視覺規範？"}
  C -->|是| ST["styles/"]
  C -->|否| D{"通用操作回饋？"}
  D -->|是| FB["feedback/"]
  D -->|否| E{"共用畫面框架？"}
  E -->|是| L["layouts/"]
  E -->|否| F{"完整頁面或頁面專用組合？"}
  F -->|是| P["pages/"]
  F -->|否| G{"跨域步驟、局部成功或快取協調？"}
  G -->|是| WF["workflows/"]
  G -->|否| H{"跨域能力畫面組合？"}
  H -->|是| W["widgets/"]
  H -->|否| I{"具體領域或平台工具能力？"}
  I -->|是| FE["features/"]
  I -->|否| J["檢查 shadcn 或既有技術責任"]
```

以構件主要責任而非檔案形式判定。完整頁面仍應將可獨立使用的領域操作交給 Feature，跨域步驟交給 Workflow；頁面專用排列不需要額外建立 Widget。

## 公開入口

| 目錄                | 公開方式                                               |
| ------------------- | ------------------------------------------------------ |
| features            | 具名 index.ts 或已有具名子入口；純查詢鍵依既有明確契約 |
| widgets / workflows | 各能力或旅程的 index.ts 具名匯出                       |
| pages               | 具名頁面元件及 Routes 所需輔助函式                     |
| layouts             | 具名 Layout、Entry、Context 及插槽                     |
| feedback / styles   | 既有具名工具或全域 CSS 入口                            |

MUST 先確認實際消費者再增加匯出；禁止用根層 barrel 暴露所有私有構件。路由能力透過 props、回呼及插槽注入，不將 Route 物件或導航實作下放到 Feature。

## 命名規範

沿用來源 Context 的產品詞彙與既有檔案慣例：目錄及檔案採 kebab-case，元件與型別採 PascalCase，函式採 camelCase，Hook 採 use 前綴；具名頁面檔採 `*-page.tsx`。查詢鍵、操作、Workflow 及 Widget 以可辨識資源或旅程命名，不以 generic、common、helper 等模糊責任命名新能力。

## 狀態與快取管理

| 狀態                       | 所有者       |
| -------------------------- | ------------ |
| URL、Search Params、導航   | Routes       |
| 頁面專用顯示狀態           | Page         |
| 共用外框與作用域 Provider  | Layout       |
| 領域查詢、異動、草稿、訂閱 | 來源 Feature |
| 跨域步驟、局部成功、恢復   | Workflow     |
| 跨域組合顯示及接線         | Widget       |
| 真實業務狀態及授權         | 來源 Context |

使用現有 TanStack Query 與作用域 QueryClient；Query Keys 依已驗證身分、資源與既有契約分範圍。來源 Feature 處理自身快取失效，Workflow 協調跨域失效與重新讀取；身分切換、撤權及舊請求晚回不得保留或恢復失效資料。不得以 UI 狀態或快取作為授權依據。DOM、LIFF、Web SDK 依客戶端生命週期啟動，SSR 不得執行特權或瀏覽器專屬操作。

## Mini App 帳戶與查詢

[帳戶選擇 Workflow](workflows/account-selection/use-account-selection.ts) 使用 Account Feature 的目錄資料，並在權限變更時更新相關 Query。身分切換時的 Query Client 生命週期見 [Mini App 外框](layouts/README.md)。

## 開發範例

使用端的 UI 實際組裝依 [shadcn 指南](../../docs/development/shadcn.md#使用端組裝要求)；TanStack 實作依 [Intent](../../docs/development/tanstack.md#intent) 載入適用技能。依根層註解規則說明快取範圍、訂閱與 SSR 等必要設計原因。

| 需求                           | 安置                                                      |
| ------------------------------ | --------------------------------------------------------- |
| Issue 建立、留言與查詢         | features/repository/issue                                 |
| 合約辨識 UI                    | features/contract/recognition                             |
| Rich Menu 編輯                 | features/rich-menu                                        |
| GPS 工具                       | features/tools/geolocation                                |
| 合約與 Issue 關聯呈現          | widgets/contract-trace                                    |
| 合約辨識、保存、登錄的跨域旅程 | workflows/contract-registration                           |
| 履約工序與 Issue 的跨域操作    | workflows/contract-trace（UI 編排）；業務不變量歸 Context |
| 儲存庫頁面與共用外框           | pages/repository、layouts/repository                      |
| 共用錯誤文字及全域主題         | feedback/failure-text.ts、styles/globals.css              |

以上使用現有目錄作為定位示例，不宣告所有功能已完成或已通過驗收。

## 驗收

從受影響的頁面驗證直連、重載、返回與拒絕。改動外框時涵蓋桌面、行動版、鍵盤、焦點與 Outlet。改動 Workflow 時涵蓋部分成功、重送與快取恢復。涉及瀏覽器依賴或路由接線時，依指南選用正式 Build、Bundle 與代表性的瀏覽器案例。

共同命令與選測範圍見 [pnpm 驗收指南](../../docs/development/pnpm.md#驗收入口)。

## 載入邊界

由 Runtime（Router／React／基礎樣式）、Session（身分／必要工作區外框）、Route（目前頁面能力）、Interaction（實際展開或操作）四個需求層級決定程式碼與資料生命週期。上層不靜態匯入僅下層需要的功能；使用具名能力入口、React lazy / Suspense 與 Router 原生路由分割，不新增通用 Loader 框架。授權監聽屬 Session 必要能力，具體 SDK 可獨立載入但不可延後至使用者主動操作；首個 authoritative snapshot 重新核對載入期間的來源權限。首頁時間軸只載入時間軸需要的能力；月曆、摘要、憑證與建立表單按實際需求載入。

Live Collection 身分由當前 Session QueryClient 依能力與 subject 共用；Query 只保有來源物件，不保存另一份業務資料。實際 Live Query 觀察者啟動 Firestore 訂閱，最後一位離開釋放。身分切換仍重建 QueryClient，失敗來源可共同重試。預載只依具體導航意圖，不全面預載業務模組。Lazy loading 不取代伺服器授權。

驗收由 [Architecture AST](../../tests/architecture/architecture.ts) 驗證啟動靜態可達性、[Bundle](../../tests/integration/client-bundle.ts) 驗證正式產物的模組與大小、[Browser](../../tests/browser/loading-boundaries.spec.ts) 驗證實際需求請求與來源回讀。區分靜態 Shell、首頁自動啟動能力和明確操作所載入的成本，不能只將同步 import 改成無條件 dynamic import 宣稱消除下載。實際裝置效能需在真實網路／裝置量測，不由 gzip 容量推斷 LCP 或 INP。
