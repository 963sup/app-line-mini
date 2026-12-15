# 原始碼導覽

先按責任選目錄，再讀該層 README 與適用的 `AGENTS.md`。

框架入口為 [router.tsx](router.tsx) 與 [start.ts](start.ts)。路由樹 `routeTree.gen.ts` 由框架生成，不手動維護。

## 職責矩陣

| 目錄 | 責任 |
| --- | --- |
| [app](app/README.md) | 頁面路由、頁面、互動、版型、流程與樣式 |
| [bootstrap](bootstrap/README.md) | 用例、Port、事件與交易組裝 |
| [contexts](contexts/README.md) | 領域模型、業務用例與公開契約 |
| [core](core/README.md) | 框架獨立的共用協定 |
| [environments](environments/README.md) | 公開及特權環境設定 |
| [infrastructure](infrastructure/README.md) | 持久化、訊息、HTTP 與平台技術實作 |
| [routes](routes/README.md) | 共用路由根、HTTP、RPC 請求入口 |
| [shadcn](shadcn/README.md) | 無業務語意的 registry UI 原語 |

## 靜態依賴

依 [跨邊界依賴矩陣](../docs/development/architecture.md#跨邊界依賴矩陣)、`AGENTS.md` 與 [架構檢查說明](../docs/development/ast.md) 核對。依各層公開入口追蹤匯入。跨 Context 消費者從 [具名協作與直接匯入登記](contexts/README.md#具名跨域契約) 開始。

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
  D -->|否| F{"HTTP 或 RPC 傳輸？"}
  F -->|是| R["routes/"]
  F -->|否| PR{"頁面網址、Loader 或導航？"}
  PR -->|是| P["app/pages/ 或 app/layouts/"]
  PR -->|否| G{"畫面或互動？"}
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

依 `AGENTS.md`、來源 Context 通用語言及框架／registry 規則。目錄與檔案採具體責任的 kebab-case，型別及元件採 PascalCase，函式採 camelCase；保留已發布識別與框架專屬命名。

## Runtime 與一致性管理

Browser、Shared、Server 分離；具名 RPC 經 Start 編譯轉換，不允許 Browser Bundle 載入服務端實作。業務授權、狀態與不變量由來源 Context 持有，Adapter 實作 I/O，Bootstrap 組裝。既有受控 Firebase 直連依 Security Rules 及來源政策驗收。LINE 瀏覽器原生操作、Webhook、身分驗證與可靠投遞依現行平台規範及 [執行流程](../docs/development/architecture.md#執行流程) 區分。

## 文件權威與治理

[Domain Map](contexts/domain-map.md)區分現行所有權與遷移目標。業務規則、操作和交付狀態以各 Context 的章程與契約為準。遇到實作和架構不一致時，先核對來源與驗收證據。

## 完整執行路徑

從既有業務操作追蹤正式入口、來源契約與驗收，新增需求優先沿用最接近的路徑。

| 路徑                 | 正式接線與可觀察結果                                                                                                                                                                                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Query                | [資源瀏覽路由](app/pages/global/browse-route.tsx)經 [帳戶目錄 Server Function](routes/functions/account/all/list-global-resources.functions.ts)執行來源分頁。游標綁定觀看者與查詢條件，每頁重新查來源讀權。[驗收](contexts/account/tests/application/directory/list-global-resources.test.ts)                |
| Command              | [Content 操作](bootstrap/operations/content/announcement.server.ts)使用來源命令與持久化 Adapter，撤回後重讀停止揭露。[驗收](../tests/integration/context-activation.test.ts)                                                                                                                                 |
| Event                | [Repository 事件](bootstrap/events/repository-event-bus.server.ts)在提交後交付訂閱者，Repository 收件匣依來源狀態及收件資格更新收件匣。[驗收](../tests/integration/notification-inbox.test.ts)                                                                                                               |
| Authorization        | [Bootstrap 身分入口](bootstrap/index.server.ts)取得 Session 主體，具名操作核對請求主體並使用當前來源資格。[驗收](../tests/browser/projects.spec.ts)                                                                                                                                                          |
| Transaction          | [Firestore 交易範圍](infrastructure/integrations/firebase-admin/firestore/transaction-scope.server.ts)接合 Core 交易契約；同一次 [跨庫後續工作](bootstrap/operations/repository/issue/follow-up.server.ts)保存目的 Issue 與收據，並發重送只成立一次。[驗收](../tests/integration/context-activation.test.ts) |
| Scheduled Job        | [平台排程](../vercel.json)呼叫[具名重送入口](routes/api/internal/retry-repository-events/route.ts)，先驗證憑證再處理持久工作。[驗收](../tests/integration/retry-repository-events.test.ts)                                                                                                                   |
| External Integration | [平台能力矩陣](infrastructure/integrations/README.md#能力矩陣)追蹤 SDK、協定、配置及正式入口。[模擬協定驗收](../tests/integration/external-tools.test.ts)                                                                                                                                                    |
| Reactive UI          | [全域資源 Widget](app/widgets/resource-list/global-resources.tsx)以 TanStack Query 管理頁面查詢與取消，Router 管理範圍，shadcn 元件提供互動。[瀏覽器入口驗收](../tests/browser/mini-app-navigation.spec.ts)                                                                                                  |

共用日誌、排程、schema 轉換與通用訊息匯流排的啟用須分別有收集端及資料契約、具名排程消費者及重疊策略、跨邊界共用的轉換契約、具名訊息消費者及可靠交付需求。目前接線見 [Infrastructure](infrastructure/README.md#公開入口)。

以資源清單為例，頁面以 Session 主體與篩選範圍建立查詢鍵，RPC 驗證輸入後交由 Bootstrap 核對主體，帳戶目錄再透過注入的來源查詢讀取當前授權。指定 Owner 時直接查該來源。未指定時才探索跨 Owner 範圍。調整此路徑時，用帳戶目錄純測試驗證游標與範圍，再用隔離 Emulator 驗證來源撤權後的重讀。[App 查詢鍵](app/features/account/query-keys.ts) · [Bootstrap 接線](bootstrap/operations/account/all/list-global-resources.server.ts) · [來源分頁驗收](../tests/integration/global-resource-pages.test.ts)

## 驗收

文件變更核對相對路徑、錨點、公開入口及命令。依賴或契約變更用 `pnpm check:architecture`，其中包含 `check:contracts`。其餘檢查按作用域和變更風險從 [pnpm 驗收入口](../docs/development/pnpm.md#驗收入口) 選用。
