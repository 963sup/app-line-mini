# 產品 Playground

`/tools` 是能力入口。使用者可從已接線的頁面操作，或者從 Demo 資源進入正式資源頁。應用程式沿用實際登入者、資源歸屬、授權、交易與來源事件。Playground 共用正式集合、權限與 API。[產品設計規格](../design/playground.md)。現行 16 個 Context、49 個 Domain Module 的所有權定義見 [Domain Module Map](../../src/contexts/domain-map.md#domain-module-map)。

## 初始化與重置

在專用本機環境執行：

```sh
pnpm firebase:exec "pnpm dev:seed:playground && pnpm test:serve --port 43217"
```

使用模擬器的預設 LINE 帳戶登入。開啟種子命令印出的 `/tools?playground=demo&…`，主機採工作區的本機網址。九個資源入口為 Demo User、Demo Enterprise、Demo Enterprise Teams、Demo Organization、Demo Organization Teams、Demo Repository、Demo Project、Demo LINE Group 和 Demo Appointment。組織隸屬示範企業，企業團隊連結到組織，儲存庫與專案由該組織持有並已建立導覽關係。Team 的隸屬與成員關係及 Repository／Project 的所有權沿用來源模型。

`organization` 定位示範資源的組織，`workspace` 選擇登入者的工作區。以非成員驗證拒絕時，保留 `organization` 並使用登入者自己的工作區，正式入口依會話及資源查核存取權。舊網址可繼續以 `workspace` 定位示範組織。

種子命令需要同一 demo 專案的 loopback Auth、Firestore 和 Storage Emulator。它經公開組裝用例建立資源，使用固定示範識別和既有專案建立收據重用原結果。種子將 LINE 模擬器的合成群組綁到 Demo Repository，初始渠道能力為空。示範身分使用帳戶選單登出，再由本機 LINE 登入選擇器切換。重置時結束這個專用指令，退出後重新執行相同命令，取得新的暫存 Emulator 及資源網址。避免對共用或匯入正式資料的 Emulator 執行種子。正式建置停用 Demo 面板，由實際資源頁繼續驗證請求。[種子程式](../../mocks/firebase/seed-playground.ts) · [隔離驗收](../../tests/browser/playground.spec.ts)

## 能力與作用域

在本機遊樂場切換至「完整能力」，可以查看 16 個 Context 與平台工具。示範網址提供組織、企業、儲存庫、專案及行程定位，清冊以這些參數開啟正式頁面。只有 API 的能力列出現有操作端點。正式業務工具目錄提供日常操作入口。

「可操作」指已有正式 UI；「部分」指可由現有資源頁、群組渠道或正式 API 操作，Playground 尚未串完全部入口。待接項目按具體旅程驗收。表內作用域描述業務資源所有權或適用上下文，操作仍由當前資格決定。

| Context | Domain Module 與業務能力 | 作用域 | Playground 現況 |
| --- | --- | --- | --- |
| Account | identity 身分、ownership 治理、team 團隊與企業歸附、profile 個人資料、follow 追蹤、gist 個人庫、sponsors 刊登、achievement 成就 | User、Enterprise、Organization、Team | 個人入口可操作，治理與團隊從 Demo 資源頁操作 |
| IAM | authorization 資格評估、membership 名冊與 Team 成員、access-invitation 邀請及接受 | User、Enterprise、Organization、Team、Repository | 組織人員與邀請可操作，庫角色從庫設定操作 |
| Repository | repository 容器與歸屬、issue 工作、issue-relation-graph 關係、discussion 討論、label 標籤、milestone 里程碑、file 文件、wiki 版本、activity 簽到簽退、contribution 貢獻、pulse 活動概況、actions 執行紀錄 | User／Organization 擁有 Repository，Team 依授權參與 | 從儲存庫入口使用正式分頁，檔案從 Content → Files 進入 Content File |
| Project | project 容器、project-item 規劃與草稿、project-view 視圖、repository-link 導覽關係、task 待辦 | User／Organization 擁有 Project，Repository 提供工作或待辦來源 | 可在業務工具操作專案生命週期、項目與欄位、視圖、儲存庫連結、個人待辦與儲存庫待辦 |
| Contract | contract 固定版本的合約、標的、證據與追溯 | Repository | 辨識與登錄可操作，資料管理從 Repository 合約頁進入 |
| Notification | inbox 收件匣、delivery 群組派送 | User、Repository、群組綁定資源 | 收件匣可操作，群組派送需要適用渠道與授權 |
| Interaction | binding 群組綁定、capability 渠道能力、interaction 交互 | 合法綁定的 User、Enterprise、Organization、Team、Project、Repository | 由具名資源設定進入，Demo 已用模擬群組驗收綁定，初始渠道能力為空 |
| Explore | discovery 瀏覽、搜尋與已授權資源 | User 與具名查詢範圍 | 可操作 |
| Conversation | conversation 收集與審核、confirmed-item 確認事項、daily-digest 摘要 | 已授權 Repository 群組政策及其管理者 | 時間軸位於首頁。聊天匯入、提醒、審核及檔案可從能力清冊前往各自入口，群聊政策及派送另行驗收 |
| Automation | follow-up 後續工作、reminder-trigger 提醒觸發 | 來源與目的 Repository、適用摘要政策 | 部分，正式後續工作 API 已接，規則管理 UI 待接 |
| Content | announcement 公告發布、修訂及撤回，file 版次、上傳與下載 | Repository | 公告可從 Tools 操作。業務工具的 Content → 檔案可在選定的 Repository 建立檔案、查閱歷史、追加版次及下載，共用儲存庫 Content → Files 的來源功能 |
| Analytics | organization-visibility 組織可見資源統計 | Organization 及當前觀看者 | 選組織後可開啟洞察，通用報表管理待具體用例 |
| Schedule | appointment 正式行程、calendar-entry 日期行程及提醒 | Repository | 日期行程、提醒及正式行程可操作。正式行程按 ID 查閱，週期排程待實作 |
| Finance | expense-claim 固定收據、申報與獨立核銷 | Organization 的 Repository | 可操作 |
| Knowledge | knowledge-entry 擬稿、固定證據、驗證、發布及撤回 | Repository | 部分，正式 API 已接，管理 UI 與分類搜尋待接 |
| Points | 積分計畫、帳戶、交易 | Organization、User | 正式積分頁及本機具名操作 |

進一步的公開操作及平台驗收依 [API 清冊](../../src/routes/api/README.md)、[現行架構](architecture.md)和 [驗收條件](architecture.md#變更與驗收)。各來源用例的完整執行期驗收仍依原發布門檻。

## 驗收紀錄

2026-12-11 以 Graphify 的種子依賴、Repomix 48 個檔案、TypeScript Native LSP 7.0.2 的組裝呼叫定義及現行 AST 檢查核對入口。型別、架構、操作契約、正式建置與 Bundle 均通過。正式 client 產物搜尋未出現 Demo 入口字樣或種子識別。隔離 Emulator 連續初始化兩次取得相同網址，Playwright 同時驗證企業、團隊、儲存庫及專案的重讀，以及從示範庫建立 Issue、收錄到示範專案，再從專案重讀。

四區導覽與群組切片以 Graphify 的 Repository／Project 公開入口、Repomix 的 Context 與 Operation Contract 盤點、TypeScript Native LSP 的群組設定和 Project 收錄引用，以及 AST 生效規則核對。型別、架構、契約、正式建置、Bundle 和變更檔格式均通過。正式客戶端產物已確認不含新示範頁面的文案。[設計與觀測範圍](../design/playground.md)。

隔離 Playwright 定向案例通過。確認相同環境連跑 Seed 取得相同網址、正式設定頁可重讀模擬群組、Scenarios 可建立並收錄 Issue、Activity 可回到專案重讀。登出後改以 Local owner 登入，Activity 顯示切換後的會話，群組設定入口回傳 403，回應未揭露群組識別。

## 正式行程

「變更跨日交接時段」以 Demo Repository 所屬的跨日行程為起點。Demo Resources、Scenarios 和 Activity 連到同一個行事曆頁，按 ID 從正式 Schedule 契約查閱。行事曆頁共用帳戶與儲存庫選擇器。可安排、以讀取的版本改期或取消，並用行程 ID 重讀已提交狀態。Seed 重跑保留已改期或取消的示範行程。

行程時點以帶 `Z` 的 UTC 時間輸入。原 Repository 讀權與 Owner 寫入資格仍由正式入口查核。遇到版本衝突，可查閱目前行程再決定是否改期。正式契約提供單筆結果與狀態，行程清單、週期排程和通知派送各依來源能力交付。[公開操作契約](../../src/contexts/schedule/contracts/operations/appointment/appointment.contract.ts) · [定向驗收](../../tests/browser/playground.spec.ts)

隔離 Playwright 通過跨日安排、舊版本改期衝突、查閱新版本後改期，以及取消後以深連結重讀。架構、契約、正式建置及 Bundle 檢查通過。定向型別檢查排除同工作樹中的 `external-tools.test.ts`，該檔的 `Promise.withResolvers` 需要高於現行 ES2022 的型別庫。

## 原子操作驗收

本次切片將 Tools 的資源分類按 15 Context 與 Platform 排列。組織及企業共用來源 Account Feature，但分別選取資源與操作，沿用現行 `/api/account/manage-owners` 入口與版本。新增 browser 案例驗證獨立組織操作及結果重讀；新增 transport schema 案例拒絕跨資源 action。此切片未完成 legacy Account Operation Contract 遷移、NativeTools 的來源域全面拆分或全庫原子操作覆蓋率；不得以清冊行數或導覽連結宣稱完成。

本輪操作清冊遷移 Account、IAM、Repository、Contract 的 50 個具名意圖。組織與企業生命週期分開識別，子問題關係與阻擋關係分開識別；保留既有 HTTP/RPC 方法、路徑、業務政策及交易。Project 業務排除，不改其 Context、操作契約、用例及測試；共用 Tools 的待辦驗證沿原行為。IAM 的舊 revoke-owner HTTP 相容入口仍待同一意圖的別名接線。其餘未遷移操作仍留在權威清冊，不能以具名契約數代替全庫驗收。

## 合併後非 Project 操作收斂

基準：`e70b4dd`（PR #5、#6 合併後）。現行 [Operation 清冊](operations.md) 有 206 筆登記，其中 Project 20 筆、具名非 Project 95 筆、待遷移 80 筆、保留協定 11 筆。此為清冊基準，非執行期驗收結果；後續依權威清冊更新，不另建平行清冊。

1. 修復非 Project 的 API 文件同步、契約檢查及受影響的型別與測試；原 CI 驗收標準不變。若失敗來源屬 Project，記錄阻礙，不在本切片改動該業務。
2. 將 Schedule、Content、Finance 的 NativeTools 操作依來源 Resource 與 Action 接回具名契約、用例及 Feature；保留相容入口及 Project 待辦的既有行為。只共用交易、驗證、查詢、表單原語等語意一致的基礎設施，不共用跨域業務分派。
3. 依現行清冊完成非 Project 待遷移意圖，優先 Repository、IAM；避免同一意圖重複命名，協定例外須有具體原因及來源用例。
4. Playground 依 Context → Resource → Operation 呈現實際可執行的操作；各操作依來源授權、作用域與交易提交，並能獨立重讀結果。單純導覽、API-only、未實作能力不得計入可執行覆蓋率。
5. 將新增跨域通用管理契約、無效 Resource × Action 組合與缺少來源契約的入口納入可重現的架構或契約檢查；不以名稱或檔案數代替語意審查。

驗收：以變更差異、正式入口、具名契約、授權與拒絕後狀態、實際 UI 操作驗證，核對 Project 專屬路徑與業務行為未變更。清冊仍有待遷移項或 CI 失敗時不得宣稱全庫完成。

### 來源操作接線：Schedule、Content、Finance

新增曆日行程與提醒 9 個具名操作；Content 的公告清單與修訂、Finance 的庫內報銷清單納入既有來源契約。原始 Tools RPC 僅保留相容分派，不再集中各領域的交易、讀權、狀態轉移與資料投影；Project 待辦執行路徑保留。既有 HTTP 方法與操作 ID 不變。新增契約仍須通過 Schema、架構及正式入口的驗收，不以清冊登記代替結果。

公告 Feed 與直接公告操作共用 Content 清單查詢；行程與提醒、公告、報銷的正式工具頁及本機 Playground 接入各自來源 Feature。共用 Workflow 僅選擇作用域與組合 Feature，不再透過 NativeTools RPC 執行非 Project 的正式 UI 操作。此階段 Project 待辦沿用舊入口，後續接線見 [Project 直接操作](#project-直接操作)。

## 非 Project 操作契約對齊

操作清冊共 223 筆：209 筆具名契約對照、14 筆平台／相容協定、0 筆待遷移。其中 Project 原 20 筆保留。HTTP 保留既有公開路徑，必要的路由參數由 Adapter 與請求 body 分開接入；RPC 使用來源 Schema。既有群組設定 HTTP 對非 Project 轉接 Interaction 具名契約，Project 保留原行為。氣象保留 CWA 外部唯讀轉接。清冊歸零是靜態接線證據，不能取代實際授權、結果重讀及瀏覽器驗收；僅頁面入口或 API-only 的能力仍不冒充直接操作元件。

## 直接操作面板

本機工具目錄依 Context → Resource → Operation 展開來源 Feature；帳戶及儲存庫選擇器只協調作用域，來源用例仍決定授權、版本與交易。Knowledge 與 Automation 新增來源表單及結果重讀，Owner 與企業歸附使用既有版本契約。Project 區塊、待辦與業務不變。個人報銷審核目前須輸入既有申報識別及版本；來源尚無承擔方的直接審核清單。平台協定、僅導航與逐操作執行期驗收另行核對，不以面板數宣稱完整驗收。

## Project 直接操作

在業務工具選擇專案所有者與目標專案，即可執行生命週期、項目與欄位、視圖及儲存庫連結的來源操作。Issue 收錄從 Repository 的 Issue 詳情選擇目的 Project。Project 項目的解除收錄使用既有具名契約。Project 的 LINE 群組綁定由 Interaction 依專案識別操作。

個人待辦與儲存庫待辦使用 `project.task.*` 契約。兩者共用來源 Feature、所屬作用域的查詢和交易；建立、編輯與完成各有具名意圖。重新開啟與刪除限個人待辦。[待辦契約](../../src/contexts/project/contracts/operations/task/task.contract.ts) · [入口查核](../../tests/browser/playground.spec.ts)
