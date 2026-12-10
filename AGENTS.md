# 專案指引

以 LINE MINI App 正式入口交付可驗證的業務能力。

- **Responsibility**　全庫架構、安全、開發與交付約束。
- **Ownership**　共通規則在此；分層與業務規格依來源所有者。
- **Boundary**　遵守任務授權；局部規則不得削弱全庫安全及架構不變量。
- **Dependencies**　依架構矩陣、鎖檔及實際工具。
- **Public API**　專案命令見 package.json；公開面依各層指引。
- **Placement**　共通規則放最近共同父層，局部差異放作用域。
- **Naming**　依來源 Context 通用語言與框架規則。
- **Runtime**　區分 Node、Browser、Emulator、部署環境。
- **Verification**　按影響選測，記錄範圍、命令、結果與阻礙。

## 規則強度與作用域

MUST／MUST NOT 為必要／禁止；SHOULD／SHOULD NOT 為優先／避免，偏離須有理由；MAY 按需。九項欄位定位作用域，子層只補差異，不必湊齊關鍵字。

- **MUST** 確認專案根、工作目錄及目標指令鏈；從根編輯子目錄須另讀沿途指引與具名來源規格。Codex 啟動由根至工作目錄，每層依 AGENTS.override.md、AGENTS.md、fallback 選取；深層優先，兄弟規則須明確引用。
- **MUST** 修改指令／override 保留適用規則及檢查器要求的覆蓋，核對根至目標 UTF-8 位元組（含分隔換行）與 project_doc_max_bytes（預設 32 KiB）；只為局部獨有決策或驗收新增指引。
- **MUST** 區分現況、目標與未交付能力；記錄違規及修正，不將違規反寫為允許規則。

[官方 AGENTS 指南](https://developers.openai.com/codex/guides/agents-md/) · [按需指引原則](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra)

## 基礎認知模型（Foundational Models）

本專案的本質是以 LINE Mini App、Messaging API 及正式操作入口提供資源導向、可信且可驗證的協作能力；介面、傳輸與儲存是實現手段，不是業務本身。

- **Business Model（本質）**：以第一性原理及下節七項業務語意定義意圖、合法行為與業務事實。
- **Architecture Model（結構）**：以 DDD、Hexagonal Architecture、Modular Monolith、CQRS、Thin Core 及按需事件驅動協作，組織所有權、責任邊界、依賴與一致性；以現行架構權威為準。
- **Technology Model（實現）**：以 TypeScript、TanStack、Firebase、Valibot、React、shadcn 等現有技術及工具的原生能力實現業務需求。
- **MUST** 依 Business → Architecture → Technology 推導決策，以實際目的、事實、不變量及客觀約束為起點；以 KISS、YAGNI、Native First、最小充分設計及可驗證結果控制複雜度。
- **MUST NOT** 由框架、資料表、UI 或設計模式反向決定業務本質；不得將三模型機械化為新分層、目錄、類別或執行框架。

原始碼推導依 [src 指引](src/AGENTS.md)，詳細方法及技術棧依[基礎模型與技術棧](docs/development/foundational-models.md)按需選讀。

## 全庫架構權威

- **MUST** 概念依[圖面索引](docs/architecture/README.md)，分層依[現行架構](docs/development/architecture.md)，[V2](docs/development/architecture-change-v2.md) 須遷移驗收才生效；業務依來源 Context。可選模式按需，衝突依規範及實作證據處理。
- **MUST** 單一事實所有者、依賴朝領域核心、跨域走提供方公開契約；Routes 接入、Infrastructure 實作 Port、Bootstrap 組裝。UI 依[原子化、領域語意化、跨域組合與流程編排](src/app/README.md)維護，避免複製業務邏輯。細節引用權威來源，不重複維護。

## 能力、語言與依賴

- **MUST** 以第一性原理及來源通用語言推導業務操作：Actor（誰在操作）、Resource（操作何種資源）、Action（執行何種行為）、Authorization（是否具備操作資格）、Policy（是否符合業務規則）、State（可見狀態或合法轉移）、Event（已發生的事實）。區分 Actor、Owner、Member、Role、Permission；授權允許不代表業務規則成立。查詢不改變業務事實，命令明確定義成功、拒絕後狀態及必要事件。依[七項業務操作語意](src/contexts/README.md#七項業務操作語意)落實至實際用例及驗收，無適用項不強造構件。
- **MUST** 入站驗證輸入與適用身分；匿名仍受資源可見性限制。來源用例依 IAM 授權，維護不變量與相依寫入原子性。
- **MUST** 跨域讀取來源公開事實，依實際查閱者權限產生明細、計數、熱力圖及彙總；不得以 Profile 主人或檢視對象身分替代查閱者授權。
- **MUST NOT** 將服務端憑證、特權 SDK 或伺服器出站 Adapter 暴露給瀏覽器；不得用正式寫入憑證或真實使用者資料做本地測試。

### 程式碼註解規範（MUST）

- **MUST** 為涉及的自有公開模組、類別、介面、函式、型別補足必要語意契約、責任及行為；以繁體中文及語言原生文件註解表達，保留英文術語。
- **MUST** 註明非顯而易見的設計意圖（Why）、業務規則、不變量、假設、技術約束、副作用、交易、並行、冪等、快取及訂閱生命週期；TanStack、Firebase 接線同樣適用。
- **MUST** 隨程式新增、修改、重構、移除同步補齊及維護必要註解，驗收其完整、正確、一致；缺失或錯誤不得通過。官方 registry、生成檔不手改。
- **MUST NOT** 撰寫空泛、重述、過時或誤導的註解，或用註解掩蓋命名與架構問題。

## Development Phase — Error Handling

- **MUST** KISS、YAGNI、Fail Fast、Fail Loud、Native First。非預期錯誤自然傳遞、保留原始物件與診斷；僅在業務不變量、安全、協定、清理或可執行恢復需要時處理。
- **MUST** 跨程序及 UI 保留可公開的原始名稱、訊息與錯誤碼，阻止憑證、個資及原始請求洩露；封裝變更核對呼叫端診斷。
- **MUST NOT** 僅為記錄、包裝、翻譯或重拋捕捉錯誤；不得遮蔽診斷、預建錯誤階層、工廠、映射、registry、錯誤碼、通用 Result、推測性重試／備援。清理舊抽象按業務與傳輸契約驗收。

## 開發期資料重置與舊制清理

- **MUST NOT** 在開發期建立／執行資料遷移、回填、雙軌讀寫、舊格式解析、備援讀取或歷史重建。模型變更以隔離開發資料重置及現行規格重建；授權內清理舊制，保留規格要求的領域紀錄、已發布 HTTP／RPC 契約與授權語意。
- **MUST** 重置前核對專案、資料庫及環境；僅 Emulator 或指定開發專案。清空正式或其他共享資料須有本次範圍的明確授權。

## 技術基準

- **MUST** Firebase Auth UID 識別操作者，Firestore 保存業務事實；Client SDK 受 Rules 約束，Admin 操作由伺服器用例授權。原生能力優先，跨域依資料所有權及一致性接線。
- **MUST** Router 管理 URL 與載入、Start RPC 接應用用例、Server Routes 接外部 HTTP；Snapshot 驅動 TanStack DB，Query 管非訂閱快取，Form 管表單；同查詢範圍單一資料路徑。
- **MUST** App 實際組裝本地 shadcn Base Nova registry 的適用元件，業務行為在使用端；[shadcn 指南](docs/development/shadcn.md)及 [App 規則](src/app/AGENTS.md)定義細節。禁止仿製適用原語或改寫官方來源。

## 規格、實作與驗收

- **MUST** 核對工作樹、既有變更、受影響呼叫端、規格及完成條件；業務變更在來源 CONTEXT.md 維護規則與正式入口／測試連結。
- **MUST** 行為變更從正式入口驗證成功、拒絕、重讀及適用重送／並行。Firebase 用全新隔離 Emulator 與測試帳戶。依 [驗收指南](docs/development/pnpm.md#驗收入口) 選最小充分驗收；重大跨層變更、發布完整驗收或明確要求時執行 pnpm verify（verify:full 為相容入口）。
- **MUST** 在授權內自主執行安全本地測試、修正本次失敗及重跑受影響項；相同輸入與產物可沿用通過結果。記錄範圍、命令、退出碼、阻礙；未驗收不宣稱通過。
- **MUST NOT** 新增 Operation Scaffold、API 路由表產生器之外的自製腳手架、程式生成器、來源模板或同步機制。框架及平台產物依正式契約維護。
- **SHOULD NOT** 在缺少實際消費需求時新增共用抽象，或重建既有用例不變量。

## 指令與驗收規則

- **MUST** 專案級指令編排統一歸 scripts，公開入口以 package.json 為準。優先選用 check、test、test:integration、test:e2e、build、verify，依變更選最小充分證據，不因日常修正重跑全量流程。
- **MUST** 純 Node 測試不得依賴外部服務；未確認無 I/O 的測試維持隔離。測試分組不得漏跑或重複；共用 Emulator、種子、連接埠及建置產物前須證明隔離與一致性。

- **MUST** 修改指令時保留原子輸入、輸出、寫入範圍、組合順序及退出碼；本機與 CI 共用入口，核對工具版本、測試、產物及副作用，使用隔離環境並保留診斷。
- **SHOULD** 原生 CLI 優先；不重複執行已由組合指令涵蓋的檢查。

## 開發指南

- **MUST** 依 [任務路由矩陣](docs/development/README.md#任務路由矩陣) 使用相關指南、工具，核對實際版本、設定、來源及結果；安置查 [src 導覽](src/README.md)，README 按需選讀，文案修改不觸發無關工具。
- **MUST** 全庫架構、跨域依賴、呼叫鏈或影響分析依 [Graphify](docs/development/graphify.md#查詢規則) 更新圖譜並查詢；唯讀／文件任務產物放暫存，以原始碼及行號查證，Firestore 另核對集合所有權與讀寫。不可用時記錄原因，以 AST／LSP／來源替代。
- **SHOULD** 複雜範圍用 Repomix、語法用 ast-grep、型別與引用用 TypeScript LSP；按需使用而非每次全跑。

## 官方 Agent 工具

- **MUST** TanStack 實作依 [Intent](docs/development/tanstack.md#intent) 查清冊並實際載入相符技能；Firebase／Google Cloud 實作使用相符官方技能。依矩陣呼叫 MCP；無技能或工具不可用時記錄理由及官方替代證據。
- **MUST** 新增／替換 registry 用 shadcn MCP；Firebase 專案、Rules、索引、部署查證用 Firebase MCP；上游 TanStack 語意／版本用 tanstack-source；Codex／OpenAI 設定用 openai-docs。先核對遠端目標與權限，禁止擴權或虛報；不可用依指南替代。
- **MAY** 依任務使用其他已配置 MCP；不需為形式而呼叫無關服務。
