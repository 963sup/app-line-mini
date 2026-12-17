# 基礎模型與技術棧（Foundational Models）

供 Codex 與開發者按需閱讀。目的不是增加固定工作流程，而是讓每次變更從同一套業務本質出發，使用現有架構及技術高效交付可驗證的結果。

權威依 `../../../AGENTS.md`、`../../../src/AGENTS.md`、[現行架構](../architecture.md)與來源 Context；本文件說明如何推導，不重新定義業務章程、依賴矩陣、工具規則或發布狀態。

## 1. 專案本質與設計哲學

專案透過 LINE Mini App、Messaging API、頁面與具名 HTTP／RPC 操作，提供資源導向的協作能力。使用者與系統操作業務資源，經可信身分、存取資格及業務規則判定後，讀取事實或產生合法狀態變化。UI、資料庫、SDK 及部署環境是實現手段。

| 第一性原理                         | 開發推導                                                                   |
| ---------------------------------- | -------------------------------------------------------------------------- |
| 業務意圖與事實不由技術決定         | 從使用者需求、來源通用語言及完成條件定義用例，不從資料表或頁面反推領域。   |
| 每個事實需要明確權威               | 單一業務所有者；衍生資料、快取與 UI 不成為第二個權威。                     |
| 外部輸入未必可信                   | 依信任邊界驗證；身分、授權、業務政策分離；AI 產出只是候選。                |
| 多個操作可能同時執行，網路可能失敗 | 依不變量決定原子性、並行控制、重送、取消與恢復；不假定一次成功或永不失敗。 |
| 資源與注意力有限                   | 有界查詢、生命週期、可量測效能；優先移除重複工作與不必要抽象。             |
| 變更不可避免                       | 用穩定語意、最小公開契約、低耦合及測試保護相容性；遵循現行開發期資料政策。 |

第一性原理決定何者必須成立；系統思維追蹤跨層影響；KISS／奧卡姆剃刀選擇最簡單充分方案；YAGNI 避免推測性抽象；Native First 優先原生能力；80/20 優先解決最大實際風險；MVP 用最小可驗證行為檢驗假設。精簡不等於削弱安全、業務不變量或必要測試。非預期錯誤遵循根層 Fail Fast／Fail Loud 規則。

## 2. 三個基礎模型

| 模型                       | 核心問題                               | 決策結果                                        |
| -------------------------- | -------------------------------------- | ----------------------------------------------- |
| Business Model（本質）     | 為誰、為何、對何種資源、允許何種行為？ | 語意、所有權、政策、狀態及事實。                |
| Architecture Model（結構） | 誰負責、如何隔離變更及維持一致性？     | Context、公開契約、責任安置、依賴與交易邊界。   |
| Technology Model（實現）   | 使用何種現有能力達成正確、高效的實作？ | 原生 API、Adapter、資料流、Runtime 及驗收方法。 |

決策方向：**Business → Architecture → Technology → Verification**。Verification 是閉環，不是第四個基礎模型。技術的客觀限制可回饋架構與產品取捨，但不能默默改寫業務規則。三個模型是認知與決策工具，不新增目錄、固定七欄物件或通用執行框架。

### Business Model：七項業務操作語意

用這七個問題拆解一次操作。各分支是檢視角度，執行順序由用例決定。

<a id="diagram-01"></a>

```mermaid
mindmap
  root((業務操作))
    意圖
      Actor 誰操作，身分從何驗證？
      Resource 哪個識別、歸屬與作用域？
      Action 是 Command 或 Query？
    判定
      Authorization 誰能對此資源執行操作？
      Policy 是否符合規則與不變量？
    結果
      State 成功或拒絕後可見什麼變化？
      Event 哪些事實已成立，是否需要投遞？
```

具體定義、所有權及關閉 Issue 範例見[七項業務操作語意](../../../src/contexts/README.md#七項業務操作語意)。Authorization 不等於 Policy；查詢不改變業務事實，命令依必要條件合法提交，成功事件不得先於事實成立。無適用項不強造構件。

### Architecture Model：責任與依賴

| 模式                      | 使用理由及界限                                                        |
| ------------------------- | --------------------------------------------------------------------- |
| DDD / Bounded Context     | 依通用語言、事實所有權及不變量劃分責任，而非 CRUD 或 UI。             |
| Hexagonal Architecture    | 以具名 Port 隔離 I/O；技術 Adapter 實作需求，來源用例決定業務。       |
| Modular Monolith          | 在單一應用內維護清楚模組邊界；不因模組化就拆分部署。                  |
| CQRS                      | 區分狀態異動及查詢語意；不必另建 Bus、資料庫或通用 Handler。          |
| Thin Core                 | 僅保留有實際共同語意的穩定協定，不納入業務政策、框架 SDK 或全域狀態。 |
| Event-driven Architecture | 對允許延後一致的效果使用必要事件；不可分割的不變量仍須原子處理。      |

| 原始碼責任                     | 適用位置                                                                                          |
| ------------------------------ | ------------------------------------------------------------------------------------------------- |
| 業務事實、規則、用例及公開契約 | [contexts](../../../src/contexts/README.md)                                                       |
| 技術中立的共用協定             | [core](../../../src/core/README.md)                                                               |
| 組裝、依賴及操作入口           | [bootstrap](../../../src/bootstrap/README.md)                                                     |
| Router、HTTP、RPC 傳輸接入     | [Page Routes](../../../src/app/pages/README.md)、[HTTP/RPC Routes](../../../src/routes/README.md) |
| 領域 UI、跨域組合及流程        | [app](../../../src/app/README.md)                                                                 |
| SDK、持久化、訊息與技術機制    | [infrastructure](../../../src/infrastructure/README.md)                                           |
| 環境設定、基礎 UI              | [environments](../../../src/environments/README.md)、[shadcn](../../../src/shadcn/README.md)      |

這是責任索引，不是新的依賴白名單。安置及匯入以[靜態依賴矩陣](../architecture.md#靜態依賴)及適用 AGENTS.md 為準。

## 3. Technology Model：現有技術棧

依 [package.json](../../../package.json)、[pnpm-lock.yaml](../../../pnpm-lock.yaml)、[pnpm-workspace.yaml](../../../pnpm-workspace.yaml) 與實際接線核對版本及用途。下表記錄能力與選擇方向，不維護平行版本清冊；已宣告、已配置、已接線與已驗收是不同狀態。RC 或 0.x 依賴尤其需要核對目前 API，不以最新版文件推定鎖定版行為。

| 分類              | 現有技術與用途                                                                                                                                    | 指南／權威                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 語言及執行        | TypeScript、Node.js、ESM、pnpm、Corepack                                                                                                          | [TypeScript](../standards/typescript.md)、[pnpm](../workflow/pnpm.md)                                                      |
| 建置與部署        | Vite（含 Rolldown）、React Vite Plugin、Nitro、Vercel、Vercel Cron                                                                                | [Vite](../stack/vite.md)、[Nitro](../stack/vite.md#nitro-與-vercel)、[Vercel 設定](../../../vercel.json)                   |
| 全端與路由        | TanStack Start、Router、Server Functions、Server Routes                                                                                           | [TanStack](../stack/tanstack.md)、[Operations](../operations.md)                                                           |
| 應用狀態          | TanStack Query、DB、Form、Pacer                                                                                                                   | [TanStack](../stack/tanstack.md)、[App](../../../src/app/README.md)                                                        |
| 專用互動及呈現    | TanStack Table、Virtual、Charts、Markdown、Highlight、Hotkeys、Pacer                                                                              | [TanStack](../stack/tanstack.md)                                                                                           |
| UI 系統           | React、React DOM、shadcn、@shadcn/react、Base UI、Tailwind CSS、Lucide React、Geist、Noto Sans TC                                                 | [shadcn](../stack/shadcn.md)                                                                                               |
| UI 工具與元件     | CVA、cn、tw-animate-css、cmdk、Embla、React Day Picker、React Resizable Panels、input-otp、Shiki                                                  | [package.json](../../../package.json)、[App](../../../src/app/README.md)                                                   |
| Schema 及資料     | Valibot（Standard Schema 相容）、TypeScript 型別推導、date-fns                                                                                    | [Operations](../operations.md)                                                                                             |
| 身分、資料及雲端  | Firebase Client／Admin SDK、Auth、Firestore、Snapshot、Transaction、Security Rules、Storage、Google Auth Library、Vercel OIDC                     | [Firebase](../integrations/firebase.md)、[Firebase 設定](../../../firebase.json)                                           |
| 平台整合          | LINE Bot SDK、LIFF、LINE Mini App、Messaging API、OpenAI HTTP API、Cloudflare Tunnel；Satori、resvg-js 用於圖像生成                               | [LINE](../integrations/line/README.md)、[OpenAI](../tooling/openai-docs.md)、[整合](../../../src/infrastructure/README.md) |
| 開發與診斷        | TanStack CLI、Router CLI、Intent、Devtools、Firebase CLI、LIFF Mock、Git、GitHub Actions                                                          | [TanStack](../stack/tanstack.md)、[LIFF Mock](../integrations/line/liff-mock.md)、[GitHub](../workflow/github.md)          |
| 品質及驗收        | TypeScript Compiler／Native LSP、Oxlint、Oxfmt、ast-grep、Node Test Runner、Playwright、Firebase Emulator；既有架構及契約檢查、Operation Scaffold | [AST](../verification/ast.md)、[pnpm 驗收](../workflow/pnpm.md#驗收入口)、[Playwright](../verification/playwright.md)      |
| Agent Engineering | Codex、AGENTS.md、Skills CLI、Intent、MCP、Graphify、Repomix、Context7                                                                            | [任務路由矩陣](../README.md#任務路由矩陣)、[Codex 設定](../../../.codex/config.toml)                                       |

OpenAI 透過既有服務端 HTTP 接線呼叫 API，並非直接依賴 OpenAI Node SDK。工具與外部服務是否可用，依當下權限、設定及實際呼叫結果判定。

### 原生能力分工

| 需求                           | 優先選擇                                                                                     |
| ------------------------------ | -------------------------------------------------------------------------------------------- |
| URL、導航、載入及預載          | TanStack Router；不在 Loader 執行業務異動。                                                  |
| 第一方 RPC、外部 HTTP／Webhook | TanStack Start Server Functions／Server Routes，共用具名操作及來源用例。                     |
| 持久業務事實、即時訂閱         | Firestore、Snapshot；Server Admin 操作仍需來源用例授權。                                     |
| 即時反應式資料與非訂閱快取     | Snapshot 驅動 TanStack DB；TanStack Query 管理非訂閱快取。同範圍單一資料路徑。               |
| 表單、資料契約                 | TanStack Form、Valibot；輸入 Schema 不等於領域政策。                                         |
| UI、表格、長清單、圖表         | 優先組裝本地適用 shadcn registry；依實際需求使用現有 TanStack 等工具，避免新增平行元件系統。 |
| 原子異動、事件及任務           | Firestore 原生 Transaction／Batch 與現有具名機制；依不變量及投遞需要選用，不預建引擎。       |

新增依賴先核對原生能力、既有消費者、執行環境、安全、版本風險與維護成本。只有可驗證需求不能由現有能力充分滿足時，才評估新增。重複功能套件按實際呼叫端與相容性取捨，不因表格列出多個工具就立即移除或全面替換。

## 4. Codex 開發閉環

1. 定位目標與範圍：核對工作樹、有效指令鏈、需求、正式入口及來源章程。純文件、樣式或技術修正不必虛構業務操作。
2. Business：回答適用七項語意與成功／拒絕條件；辨識真正所有者、信任邊界及不變量。
3. Architecture：追查既有具名用例、契約、Port、消費者及靜態依賴，選最小充分安置；辨識是否需要交易、事件或跨層協作。
4. Technology：依 [任務路由矩陣](../README.md#任務路由矩陣) 選技能、MCP、CLI 與現有 API。涉及不熟悉的套件接線時，按需使用相符技能或上游文件。版本及 API 查證以實際工具與官方來源為準。
5. Verification：依影響選 [現有驗收入口](../workflow/pnpm.md#驗收入口)，確認正式入口的正確性及適用的授權、拒絕、重讀、並行、重送、依賴和 Runtime 邊界；對失敗定位根因、修正、重跑受影響項。

以上是決策閉環而非固定提交模板。小變更可直接推導與驗收；複雜變更才查圖譜、封裝上下文或拆分階段。Graphify 使用條件及更新依[圖譜規則](../tooling/graphify.md#查詢規則)；Repomix、AST、LSP、Context7 按實際需要選用。不新增平行工具鏈，不虛報工具、測試或部署結果。

### 範例：擴充具名業務操作

以關閉 Issue 為例，先查來源的操作資格、可關閉條件、合法狀態及必要事件；再定位 Repository 的現行用例與公開契約，必要的資料與授權一致性依來源規則處理；最後組合既有 TanStack 入口、Valibot 契約、Firebase Adapter 與適用 UI。測試驗證允許、拒絕及適用的版本衝突，不能只確認 UI 顯示成功。

若僅改善 Issue 列表的呈現，則保持既有業務語意與公開契約，優先使用原生虛擬化或查詢能力，依實際問題量測及驗收，不為形式而改動 Domain 或 Core。

## 5. 治理與完成條件

根層定義 WHY（共同認知）；src 定義 WHAT（實作推導）；巢狀 AGENTS.md 僅保存局部獨有約束；README、CONTEXT.md 與各主題指南提供詳細權威及按需上下文；程式、測試與實際結果提供證據。共同規則不重複散佈，不讓指令鏈膨脹成另一套框架。

完成變更時依根層要求記錄實際範圍、主要取捨、驗收命令、結果與未解阻礙；文件及規則變更只驗證相關連結、語意一致性、作用域與指令預算，不為純文案重跑無關測試。若必要工具不可用，提供替代證據並保留未驗證狀態。
