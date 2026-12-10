# 應用呈現層

`pages/` 組合完整頁面，`layouts/` 管理共用版型，`features/` 提供領域能力，`widgets/` 組合跨領域 UI，`workflows/` 編排使用者旅程，`feedback/` 維護共用錯誤呈現，`styles/` 維護全域樣式。路由入口在 [routes](../routes/README.md)，伺服器接線在 [bootstrap](../bootstrap/README.md)。[架構規範](../../docs/development/architecture.md)（我們正在前往 [V2 目標架構](../../docs/development/architecture-change-v2.md)）

## 目錄結構

維持七個主要目錄。以下為依責任選擇的安置模板，不是要求立即建立目錄或搬移現有實作。

```text
app/
├── features/<context>/<capability>/
│   ├── components/    # 領域 UI
│   ├── hooks/         # 互動與訂閱生命週期
│   ├── queries/       # 查詢與快取契約
│   ├── mutations/     # 操作提交與快取協調
│   ├── forms/         # 表單及輸入狀態
│   ├── models/        # UI 專屬模型與轉換
│   └── index.ts       # 按需提供公開入口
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

現行 Feature 也包含 `rich-menu/` 與 `tools/` 等具名平台工具能力，不要求為它們新增 Bounded Context。現有 `feedback/failure-text.ts` 和 `styles/globals.css` 足以表達目前責任時不再拆分。子目錄僅在多個構件有清楚共同責任時建立；優先延續來源能力現有檔案與命名。

## 職責矩陣

| 目錄 | 所有權 | 不負責 |
| --- | --- | --- |
| features | 來源領域能力、UI、表單、查詢、異動、草稿及訂閱 | 跨域流程、業務授權及持久化不變量 |
| feedback | 共用錯誤文字、呈現用回饋工具；按需擴充 | 領域政策、Router 錯誤邊界、全域業務狀態 |
| layouts | 共用外框、側欄、內容槽、響應式及作用域 Provider | 頁面專屬內容、直接資料讀寫 |
| pages | 完整畫面、頁面專用組合及排列 | Route 宣告、loader、直接資料讀寫 |
| styles | 全域 CSS、主題、Design Tokens | 功能專屬 CSS、業務狀態 |
| widgets | 跨域能力的顯示組合、事件接線、插槽 | 多步異動順序、直接 RPC 或平台操作 |
| workflows | 跨域步驟、局部成功、重送、跨域快取協調 | 伺服器業務不變量、直接 RPC 或平台操作 |

## 靜態依賴

```mermaid
flowchart TD
  subgraph ROUTES["routes/"]
    R["Page Routes"]
    RPC["Server Functions"]
  end
  subgraph APP["app/"]
    subgraph COMPOSITION["畫面組合"]
      P["pages/"]
      L["layouts/"]
      W["widgets/"]
    end
    subgraph ORCHESTRATION["流程編排"]
      WF["workflows/"]
    end
    subgraph CAPABILITY["領域能力"]
      F["features/"]
    end
    subgraph SHARED["共用呈現"]
      FB["feedback/"]
      ST["styles/"]
    end
    P --> L
    P --> W
    P --> WF
    P --> F
    L --> W
    L --> WF
    L --> F
    W --> WF
    W --> F
    WF --> F
    F --> FB
  end
  subgraph EXTERNAL["公開能力"]
    UI["shadcn/"]
    CC["Context Client Contracts"]
    BA["公開 Browser Adapters"]
  end
  R --> P
  R --> L
  R --> F
  R --> RPC
  R --> ST
  F --> RPC
  F --> CC
  F --> BA
  F --> UI
```

箭頭為允許的主要靜態依賴，不是 Runtime 呼叫順序；subgraph 不授權組內任意互相匯入。圖省略共用呈現及客戶端契約的部分邊，以下白名單補充細部判定。現行 [架構矩陣](../../docs/development/architecture.md#靜態依賴)、各目錄 AGENTS.md 與驗收程式仍為生效規範；V2 是遷移目標，不因本 README 自動擴大匯入權限。

## 依賴白名單

| 匯入來源 | 可使用的其他 App 公開介面 | App 外部介面 |
| --- | --- | --- |
| pages | layouts、widgets、workflows、features、共用呈現工具 | shadcn、客戶端契約 |
| layouts | 具名 layouts、widgets、workflows、features、共用呈現工具 | shadcn、客戶端契約 |
| widgets | 具名 widgets、workflows、features、共用呈現工具 | shadcn、客戶端契約 |
| workflows | 具名 workflows、features、共用呈現工具 | shadcn、客戶端契約 |
| features | 同一 Feature 內部、共用呈現工具 | shadcn、客戶端契約、具名 RPC、公開 Browser Adapter |
| feedback | 自身共用呈現實作 | 必要的通用呈現工具，依現行規範 |
| styles | 自身樣式 | 樣式套件及平台字體 |

共用呈現工具包括公開 feedback 工具及適用樣式；全域 CSS 由既有入口載入，不要求各構件重複匯入。Feature 的具名純 Query Key 契約可由 Workflow 依既有規則直接使用。Page Route 的 Loader 可使用具名查詢 RPC；Page 元件本身不得繞過 Feature。

- MUST：跨責任邊界使用指定公開入口，檢查實際解析路徑、型別匯入、再匯出、動態匯入及循環。
- MUST NOT：Feature 直接依賴其他 Feature；Page、Layout、Widget、Workflow 直接接入 RPC 或平台 Adapter；App 匯入服務端實作或 Context 私有業務模型。
- MUST NOT：用 feedback、styles、共用 barrel 或任意 utils 目錄規避所有權。未列出的跨邊界依賴不得自行擴張；如現行具名例外與本表不同，先核對規範及檢查程式。

## 內部構件分類

| 構件 | 安置規則 |
| --- | --- |
| components | 隨實際擁有畫面責任的 Feature、Widget、Workflow、Page 或 Layout |
| hooks | 隨擁有互動、訂閱或流程生命週期的能力 |
| queries | 來源 Feature；查詢選項、Query Keys、資料讀取 |
| mutations | 來源 Feature；具名操作、提交狀態、來源快取失效 |
| forms | 來源 Feature；旅程專屬表單可留在 Workflow |
| models | UI 專屬 View Model 與轉換；不重新定義 Domain Model |
| steps / state | Workflow 專屬跨域步驟、局部成功及恢復狀態 |

優先使用既有具名檔案，例如 `query-keys.ts`、`use-*.ts`，而非為單一檔案建立空泛分類目錄。通用無業務語意的互動原語歸 shadcn；不在 app 根層新增 components、hooks、services、utils、lib、store 或 types 作為無所有權的收納目錄。

## 程式安置決策樹

```mermaid
flowchart TD
  Q["新增構件"] --> A{"伺服器業務政策或持久化不變量？"}
  A -->|是| CT["來源 Context"]
  A -->|否| B{"路由、URL 或 loader？"}
  B -->|是| RT["routes/"]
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

| 目錄 | 公開方式 |
| --- | --- |
| features | 具名 index.ts 或已有具名子入口；純查詢鍵依既有明確契約 |
| widgets / workflows | 各能力或旅程的 index.ts 具名匯出 |
| pages | 具名頁面元件及 Routes 所需輔助函式 |
| layouts | 具名 Layout、Entry、Context 及插槽 |
| feedback / styles | 既有具名工具或全域 CSS 入口 |

MUST 先確認實際消費者再增加匯出；禁止用根層 barrel 暴露所有私有構件。路由能力透過 props、回呼及插槽注入，不將 Route 物件或導航實作下放到 Feature。

## 命名規範

沿用來源 Context 的產品詞彙與既有檔案慣例：目錄及檔案採 kebab-case，元件與型別採 PascalCase，函式採 camelCase，Hook 採 use 前綴；具名頁面檔採 `*-page.tsx`。查詢鍵、操作、Workflow 及 Widget 以可辨識資源或旅程命名，不以 generic、common、helper 等模糊責任命名新能力。

## 狀態與快取管理

| 狀態 | 所有者 |
| --- | --- |
| URL、Search Params、導航 | Routes |
| 頁面專用顯示狀態 | Page |
| 共用外框與作用域 Provider | Layout |
| 領域查詢、異動、草稿、訂閱 | 來源 Feature |
| 跨域步驟、局部成功、恢復 | Workflow |
| 跨域組合顯示及接線 | Widget |
| 真實業務狀態及授權 | 來源 Context |

使用現有 TanStack Query 與作用域 QueryClient；Query Keys 依已驗證身分、資源與既有契約分範圍。來源 Feature 處理自身快取失效，Workflow 協調跨域失效與重新讀取；身分切換、撤權及舊請求晚回不得保留或恢復失效資料。不得以 UI 狀態或快取作為授權依據。DOM、LIFF、Web SDK 依客戶端生命週期啟動，SSR 不得執行特權或瀏覽器專屬操作。


## Mini App 帳戶與查詢

Account 訂閱 Firestore 的帳戶存取權變更訊號，帳戶目錄經伺服器查詢取得授權後的資料。Mini App 的[帳戶選擇流程](workflows/workspace/use-account-selection.ts)更新各 Context 對應的查詢範圍，遇到撤權時重設範圍。查詢清單由 Context 的資料所有權與實際消費者決定。切換身分時重新建立 Mini App QueryClient。

## 錯誤處理

Router 錯誤頁由 TanStack Router 接管。建立帳戶、專案與儲存庫的表單使用 TanStack Query 的 mutation 狀態顯示失敗。專案表單直接呈現用例回傳的拒絕狀態。建立請求結果未確認時，帳戶與專案沿用原請求識別碼，讓使用者確認結果。[根層錯誤處理規則](../../AGENTS.md)

## 開發範例

使用端的 UI 實際組裝依 [shadcn 指南](../../docs/development/shadcn.md#使用端組裝要求)；TanStack 實作依 [Intent](../../docs/development/tanstack.md#intent) 載入適用技能。依根層註解規則說明快取範圍、訂閱與 SSR 等必要設計原因。

| 需求 | 安置 |
| --- | --- |
| Issue 建立、留言與查詢 | features/repository/issue |
| 合約辨識 UI | features/contract/recognition |
| Rich Menu 編輯 | features/rich-menu |
| GPS 工具 | features/tools/geolocation |
| 合約與 Issue 關聯呈現 | widgets/contract-trace |
| 合約辨識、保存、登錄的跨域旅程 | workflows/contract-registration |
| 履約工序與 Issue 的跨域操作 | workflows/contract-trace（UI 編排）；業務不變量歸 Context |
| 儲存庫頁面與共用外框 | pages/repository、layouts/repository |
| 共用錯誤文字及全域主題 | feedback/failure-text.ts、styles/globals.css |

以上使用現有目錄作為定位示例，不宣告所有功能已完成或已通過驗收。

## 機械化驗收

| 檢查 | 通過條件 |
| --- | --- |
| pnpm check:architecture | 公開入口、AST 依賴、循環與 Runtime 邊界符合現行規範 |
| pnpm typecheck | 具名契約與元件型別正確 |
| pnpm build、pnpm check:bundle | 正式建置及瀏覽器依賴隔離通過 |
| 受影響 Playwright 案例 | 直連、重載、返回、權限拒絕、身分切換與操作結果 |
| Workflow 行為測試 | 局部成功、重送、受影響快取及恢復路徑 |
| Layout / UI 行為測試 | 桌面、行動、鍵盤、焦點及 Outlet |

AST 檢查無法單獨證明業務語意或可存取性；仍需來源審查及實際行為驗收。新增 V2 規則時同步核對架構檢查覆蓋，不將文件新增視為檢查已實作。

## 驗收

重新生成路由樹後執行 `pnpm build`、`pnpm typecheck` 與 `pnpm check:bundle`。涉及全局行為時從應用正常入口核對冷啟動、直接重載、路由切換及錯誤重試。中介層變更另外驗證受保護的 Server Function 與適用的對外 HTTP 契約。 [TanStack 規範](../../docs/development/tanstack.md)
