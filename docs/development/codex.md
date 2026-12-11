# Codex 開發指南

本指南描述代理使用既有儲存庫的工作方式，不增加業務政策、架構權限或固定驗收流程。遵守[根層規則](../../AGENTS.md)、目標作用域指引、[現行架構](architecture.md)及 V2 採納條件。

## 任務與證據

從需求、可觀察結果與限制出發。依 [三個基礎模型](foundational-models.md)判斷業務語意、責任歸屬及技術選擇。從正式入口或已知符號開始，沿實際呼叫與資料所有權追到來源 Context，再定位必要改動。純文件或局部技術任務不需要套用全部業務語意。

- 先確認工作樹、基準提交、未提交變更與適用指引；保留其他任務的改動。
- 業務所有權查 [Domain Map](../../src/contexts/domain-map.md) 與[領域索引](../../src/contexts/README.md)。候選 Context 不代表已交付能力；不得僅因目錄存在便移轉所有權。
- 依[任務路由矩陣](README.md#任務路由矩陣)選擇工具。已知符號用本機搜尋或 LSP；未知拓撲用 Graphify；需要完整局部來源才用 Repomix。圖譜與封裝須核對基準，不能代替現行程式、契約或 Runtime 證據。
- 技術問題優先查鎖定版本與原生能力。Skills 提供專項方法，MCP 提供具名外部能力；不可用時記錄影響並選擇可靠替代，不將工具不可用當作驗證成功。新工作階段需要執行命令時，依 [環境準備](pnpm.md#新工作階段的環境準備) 先確認可執行的隔離工作區及鎖定工具；不要將上一階段的工具可用性或沙箱存續當成前提。
- 小任務直接完成；複雜任務依需要拆成可獨立理解及驗證的切片。計畫不是額外架構層，也不要求每次建立文件。

### 產品任務的局部開發

依 Business → Architecture → Technology 推導實際需求及成功條件。從 [需求索引](../../src/contexts/README.md#從需求找到修改點)定位來源 Context 與 Domain Module，再按資料流選讀統一語言、公開契約、Port、Adapter、Bootstrap 接線與定向測試。具名公開契約能承接既有語意時直接重用，涉及第二個所有者才沿協作契約展開。

從一個可驗收的業務結果選擇最接近的正式執行路徑。沿用 Core 契約、Infrastructure 技術機制與 Bootstrap 組裝，UI 及平台接點優先使用已採用的 TanStack、Firebase 原生能力與 shadcn Registry 元件。由來源 Context 決定授權、政策、狀態與事件，再沿實際消費者接到操作入口。由具體切片發現的技術缺口推動架構演進。共用構件須有已知消費者與一致語意。[八種正式執行路徑](../../src/README.md#完整執行路徑)

從本機搜尋、已知符號及來源測試開始。匯入方向或框架入口有疑問時用 AST，需要確認型別與引用時用 TypeScript Native LSP，跨域拓撲不明時用 Graphify。需一次閱讀多個相關檔案時限定 Repomix 封裝範圍。MCP、Skills 與 CLI 按實際服務、技術及鎖定版本選用。證據已足以判定影響時，以相關檢查和案例完成驗證。[任務路由矩陣](README.md#任務路由矩陣)

用實際功能變更觀察工作能否在來源域內完成、公開契約是否重用、哪些消費者需要跟著修改，以及為理解與驗證讀取了哪些路徑、執行了哪些檢查。從既有差異與測試結果取證。主張效率改善時，使用同類任務或相同驗證條件比較上下文範圍與耗時。以行為正確性、業務價值與維護成本決定是否調整架構，開啟範圍依[現行架構基準](architecture.md#現行架構基準)。

### TanStack 任務路由

先跟到實際匯入者及鎖定版本。以 `intent list --json` 選擇最小技能，讀取相應套件技能及其必要前置；對不上該版 API 時回查安裝來源。[TanStack 指南](tanstack.md#intent)集中維護技能索引、Source MCP 與 CLI 入口。用 Graphify 定位跨邊界候選，Repomix 按資料流封裝，LSP 從具名呼叫點核對定義與引用。從 Router Loader、Query key 或 DB Collection 找到實際資料讀取方，先以瀏覽器請求計數或具名 Devtools 面板重現，再決定哪些路徑需要改動。

## 執行與觀察

使用 [package.json](../../package.json) 的具名命令與 [pnpm 驗收入口](pnpm.md#驗收入口)。先判斷待證明的主張，再選擇證據；不新增通用驗收編排器。

| 問題 | 現有觀察入口 |
| --- | --- |
| 依賴、契約或所有權 | [AST](ast.md)、架構檢查及來源公開契約 |
| 型別與引用 | [TypeScript LSP](typescript-native-lsp.md)、typecheck |
| 資料、授權及交易 | [Firebase Emulator](firebase.md)、定向整合案例 |
| LINE 行為 | [LINE 指南](line.md)、[LIFF Mock](liff-mock.md)及既有模擬器 |
| UI 行為 | [Playwright](playwright.md)、DOM、截圖及正式操作結果 |
| 遠端失敗 | [GitHub](github.md) 的對應 SHA、job、step 與日誌 |

需要並行寫入時使用獨立工作樹；啟動服務前核對資料環境、連接埠、程序及產物位置，無法確認隔離時依序執行。不要使用正式憑證或自行擴大權限。保留首個可操作錯誤及相關日誌；區分環境、契約與業務失敗，修正後按影響範圍重跑。不得將未執行的檢查視為通過。

## 任務延續

短任務使用當前工作階段即可。跨工作階段或需要交接的複雜任務，優先沿用既有 Issue、PR 或任務紀錄；只在沒有合適入口且確有需要時建立具名計畫，按文件主要責任安置。暫存診斷產物依既有工具指南保留。

交接資訊只需足以恢復工作：

- 目標、範圍、基準及工作分支；
- 已確認的所有權、決策及來源連結；
- 已完成改動、剩餘切片與阻礙；
- 已執行命令、退出碼、證據位置與未覆蓋範圍。

恢復時重新核對 Git 差異與證據基準，避免重做已有有效證據的工作。長期業務或架構決策回寫來源章程或 [決策索引](../decisions/README.md)，不讓任務紀錄成為第二套規格。

## 持續改善工作環境

遇到可重現的代理失敗，先辨認缺少的是導航、語意、工具、執行環境、診斷或機械化約束。修正最接近原因的既有構件，而非增加全庫 Prompt。

| 缺口 | 優先改善位置 |
| --- | --- |
| 找不到所有者或入口 | 來源章程、Domain Map、README |
| 重複性專項工作 | 既有 Skill 或具名原生命令 |
| 可確定判斷的違規 | 現有架構、型別、契約或測試檢查 |
| 錯誤難以定位 | 來源診斷、路徑、規則與原始錯誤 |
| 文件或圖譜過時 | 來源文件與基準資訊 |
| 開發流程過慢 | 先量測實際命令與階段，再消除重複工作 |

規則應保留最接近其責任的單一來源；AGENTS.md 只放必要約束與導航，詳細方法按需查閱。清理範圍依實際問題與風險決定，不額外建立常駐代理、排程、生成器或重複檢查。速度改善須有同條件量測，不以刪減安全或業務驗收換取速度。

## 官方參考

- [Harness engineering](https://openai.com/index/harness-engineering/)
- [Rethinking skills and prompts for GPT-6 Astra](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra)
- [Codex AGENTS.md](https://developers.openai.com/codex/guides/agents-md/)
- [Codex Skills](https://developers.openai.com/codex/skills/)
