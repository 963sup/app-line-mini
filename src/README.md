# 原始碼導覽

依變更責任選擇目錄。本文件是全庫原始碼的導覽及安置索引，不取代各層規範。[現行架構](../docs/development/architecture.md) · [V2 目標架構](../docs/development/architecture-change-v2.md) · [src 指引](AGENTS.md) · [專案根指引](../AGENTS.md)。V2 目標規則須完成遷移與驗收才生效。

## 目錄結構

```text
src/
├── app/
├── bootstrap/
├── contexts/
├── core/
├── environments/
├── infrastructure/
├── routes/
├── shadcn/
├── router.tsx
├── start.ts
├── routeTree.gen.ts
├── AGENTS.md
└── README.md
```

框架根入口保留於 src/，routeTree.gen.ts 由框架生成，不手動維護。

## 職責矩陣

| 目錄           | 責任                              | 開發導覽                           | 作用域指引                         |
| -------------- | --------------------------------- | ---------------------------------- | ---------------------------------- |
| app            | 頁面、互動、版型、流程與樣式      | [README](app/README.md)            | [AGENTS](app/AGENTS.md)            |
| bootstrap      | 用例、Port、事件與交易組裝        | [README](bootstrap/README.md)      | [AGENTS](bootstrap/AGENTS.md)      |
| contexts       | 領域模型、業務用例與公開契約      | [README](contexts/README.md)       | [AGENTS](contexts/AGENTS.md)       |
| core           | 框架獨立的共用協定                | [README](core/README.md)           | [AGENTS](core/AGENTS.md)           |
| environments   | 公開及特權環境設定                | [README](environments/README.md)   | [AGENTS](environments/AGENTS.md)   |
| infrastructure | 持久化、訊息、HTTP 與平台技術實作 | [README](infrastructure/README.md) | [AGENTS](infrastructure/AGENTS.md) |
| routes         | 頁面、HTTP、RPC 請求入口          | [README](routes/README.md)         | [AGENTS](routes/AGENTS.md)         |
| shadcn         | 無業務語意的 registry UI 原語     | [README](shadcn/README.md)         | [AGENTS](shadcn/AGENTS.md)         |

## 靜態依賴

依 [現行靜態依賴矩陣](../docs/development/architecture.md#靜態依賴)、[作用域指引](AGENTS.md) 與 [架構檢查說明](../docs/development/ast.md) 核對。依各層公開入口追蹤匯入。跨 Context 消費者從 [具名協作與直接匯入登記](contexts/README.md#具名跨域契約) 開始。

## 內部構件分類

業務構件歸 Context，技術 Adapter 歸 Infrastructure，組裝歸 Bootstrap，傳輸歸 Routes，呈現歸 App，通用 UI 原語歸 shadcn，共用協定依 Core 准入，環境讀取歸 Environments。細部分類由各層 README 持有。

## 程式安置決策樹

```mermaid
flowchart TD
  Q["新增或修改構件"] --> A{"業務事實、用例或政策？"}
  A -->|是| CT["contexts/"]
  A -->|否| B{"部署環境值？"}
  B -->|是| E["environments/"]
  B -->|否| C{"SDK、I/O 或技術實作？"}
  C -->|是| I["infrastructure/"]
  C -->|否| D{"組裝、注入或事件註冊？"}
  D -->|是| BO["bootstrap/"]
  D -->|否| F{"網址、Loader 或傳輸？"}
  F -->|是| R["routes/"]
  F -->|否| G{"畫面或互動？"}
  G -->|是| H{"官方 registry 原語？"}
  H -->|是| UI["shadcn/"]
  H -->|否| APP["app/"]
  G -->|否| J{"符合共用協定准入？"}
  J -->|是| CORE["core/"]
  J -->|否| K["留在原所有者或重新判定責任"]
```

先選擇實際所有者，依任務讀該層 README 相關章節、有效 AGENTS.md 及適用來源規格。不因檔案形式相似或預期重用而新增共用層。

## 公開入口

依上方職責矩陣及各層 README 的「公開入口」定位。Context 契約、Bootstrap 具名操作、App 公開能力與技術介面各有指定消費者；不建立暴露私有實作的全庫 barrel。

## 命名規範

依 [src/AGENTS.md](AGENTS.md)、來源 Context 通用語言及框架／registry 規則。目錄與檔案採具體責任的 kebab-case，型別及元件採 PascalCase，函式採 camelCase；保留已發布識別與框架專屬命名。

## Runtime 與一致性管理

Browser、Shared、Server 分離；具名 RPC 經 Start 編譯轉換，不允許 Browser Bundle 載入服務端實作。業務授權、狀態與不變量由來源 Context 持有，Adapter 實作 I/O，Bootstrap 組裝。既有受控 Firebase 直連依 Security Rules 及來源政策驗收。LINE 瀏覽器原生操作、Webhook、身分驗證與可靠投遞依現行平台規範及 [V2 執行流程](../docs/development/architecture-change-v2.md#執行流程) 區分。

## 文件權威與治理

| 問題                   | 權威來源                                                                               |
| ---------------------- | -------------------------------------------------------------------------------------- |
| 全庫強制規則與作用域   | [根 AGENTS.md](../AGENTS.md)                                                           |
| 概念架構               | [圖面索引](../docs/architecture/README.md)                                             |
| 現行分層與依賴         | [architecture.md](../docs/development/architecture.md)                                 |
| 目標遷移與驗收         | [architecture-change-v2.md](../docs/development/architecture-change-v2.md)             |
| 各層開發細節           | 上方八層 README 與有效 AGENTS.md                                                       |
| 子域、現行與目標所有權 | [Domain Map](contexts/domain-map.md)                                                   |
| 業務不變量、操作及驗收 | [領域文件閱讀索引](contexts/README.md#領域文件閱讀索引)所列來源章程、詞彙、模型及 Port |
| 工具與版本             | [開發指南](../docs/development/README.md)、[package.json](../package.json)、鎖檔       |

README 提供導覽及安置依據。局部 AGENTS.md 只補充此範圍才適用的約束。遇到實作與生效架構不符，從來源與驗收證據定位差異。

## 開發範例

| 任務                    | 首讀位置                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| 新增頁面或領域 UI       | [App](app/README.md)、[Routes](routes/README.md)                                                             |
| 新增業務能力或跨域協作  | [Contexts](contexts/README.md)、來源章程                                                                     |
| 新增 HTTP／RPC          | [Routes](routes/README.md)、[Operation Contract](core/operation/README.md)、[Bootstrap](bootstrap/README.md) |
| LINE／Firebase 技術整合 | [Infrastructure](infrastructure/README.md)、[Environments](environments/README.md)                           |
| 共用協定或 UI 原語      | [Core](core/README.md)、[shadcn](shadcn/README.md)，依責任選擇                                               |

## 完整執行路徑

從既有業務操作追蹤正式入口、來源契約與驗收，新增需求優先沿用最接近的路徑。

| 路徑                 | 正式接線與可觀察結果                                                                                                                                                                                                                                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Query                | [資源瀏覽路由](routes/_mini-app/browse/$section/route.tsx)經 [Explore Server Function](routes/functions/explore/all/list-global-resources.functions.ts)執行來源分頁。游標綁定觀看者與查詢條件，每頁重新查來源讀權。[驗收](contexts/explore/tests/application/all/list-global-resources.test.ts)        |
| Command              | [Content 操作](bootstrap/operations/content/announcement.server.ts)使用來源命令與持久化 Adapter，撤回後重讀停止揭露。[驗收](../tests/integration/context-activation.test.ts)                                                                                                                           |
| Event                | [Repository 事件](bootstrap/events/repository-event-bus.server.ts)在提交後交付訂閱者，Notification 依來源狀態及收件資格更新收件匣。[驗收](../tests/integration/notification-inbox.test.ts)                                                                                                             |
| Authorization        | [Bootstrap 身分入口](bootstrap/index.server.ts)取得 Session 主體，具名操作核對請求主體並使用當前來源資格。[驗收](../tests/browser/projects.spec.ts)                                                                                                                                                    |
| Transaction          | [Firestore 交易範圍](infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts)接合 Core 交易契約；同一次 [Automation 操作](bootstrap/operations/automation/follow-up.server.ts)保存來源結果與 Run，並發重送只成立一次。[驗收](../tests/integration/context-activation.test.ts) |
| Scheduled Job        | [平台排程](../vercel.json)呼叫[具名重送入口](routes/api/internal/retry-repository-events/route.ts)，先驗證憑證再處理持久工作。[驗收](../tests/integration/retry-repository-events.test.ts)                                                                                                             |
| External Integration | [平台能力矩陣](infrastructure/integrations/README.md#能力矩陣)追蹤 SDK、協定、配置及正式入口。[模擬協定驗收](../tests/integration/external-tools.test.ts)                                                                                                                                              |
| Reactive UI          | [全域資源 Feature](app/features/explore/all/global-resources.tsx)以 TanStack Query 管理頁面查詢與取消，Router 管理範圍，shadcn 元件提供互動。[瀏覽器入口驗收](../tests/browser/workspace-navigation.spec.ts)                                                                                           |

共用日誌、排程、schema 轉換與通用訊息匯流排的啟用須分別有收集端及資料契約、具名排程消費者及重疊策略、跨邊界共用的轉換契約、具名訊息消費者及可靠交付需求。目前接線見 [Infrastructure](infrastructure/README.md#公開入口)。

以資源清單為例，頁面以 Session 主體與篩選範圍建立查詢鍵，RPC 驗證輸入後交由 Bootstrap 核對主體，Explore 再透過注入的來源查詢讀取當前授權。指定 Owner 時直接查該來源。未指定時才探索跨 Owner 範圍。調整此路徑時，用 Explore 純測試驗證游標與範圍，再用隔離 Emulator 驗證來源撤權後的重讀。[App 查詢鍵](app/features/explore/query-keys.ts) · [Bootstrap 接線](bootstrap/operations/explore/all/list-global-resources.server.ts) · [來源分頁驗收](../tests/integration/global-resource-pages.test.ts)

## 驗收

文件變更核對相對路徑、錨點、公開入口及命令。依賴或契約變更用 `pnpm check:architecture`，其中包含 `check:contracts`。其餘檢查按作用域和變更風險從 [pnpm 驗收入口](../docs/development/pnpm.md#驗收入口) 選用。
