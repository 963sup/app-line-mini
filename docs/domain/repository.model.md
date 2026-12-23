# 儲存庫與協作 · 領域模型

儲存庫決定讀寫、版本與協作結果。專案收錄、通知與成就各自判定後續效果。

[模組清冊](README.md) · [領域模型](repository.model.md) · [不變量](repository.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

<a id="scope"></a>

## 責任與邊界

### 使命與責任邊界

讓作業發起人與協作者在有明確歸屬的容器內建立、關聯及追蹤工作。

- **自主決策**　Repository 管理來源歸屬及授權。Issue 持有工作，關係圖持有相依，Actions 協調流程，Content 管理公告。
- **協作邊界**　IAM 提供資格。Workforce 提供參與判定，Resource 提供檔案，Channel 提供群聊證據。Project 決定收錄。公告採納不轉移原始證據。

### 業務情境與驗收依據

Repository 涵蓋業務資源管理及[內容治理](#scope-41)。庫內工作與對話共用來源識別、讀權和歸屬世代。公告、群聊證據、已確認事項與摘要各守自己的版本與狀態，採納仍由目的用例決定。

Repository 提供來源身分與歸屬 → 庫內工作、活動及已成立事件；Resource.Information 持有庫內檔案與固定版次 （證據來源）→ Repository 持有 Issue 證據引用與來源庫授權；庫內工作、活動及已成立事件 → Project 依自身用例採用；庫內工作、活動及已成立事件 → Notification 收件匣依自身用例採用。

庫的管理入口由 [Repository 用例](../../src/contexts/collaboration/application/repository-manage-repository.command.ts)裁定操作與結果。IAM 提供當前資格，持久化僅依同次交易讀得的版本與來源規則提交。

### 版本控制與庫內協作

[資料版本控制](#model-11)提供 Branch、Fork、Pull Request、Commit 與 Push 的正式具名操作、授權交易及 Repository Content、Branches、Commits、Fork 及 Pull requests 頁面。目前版本化獨立的 Data documents（純文字、JSON 物件、JSON 陣列及區塊文件），避免另立 File／Wiki 的當前狀態或繞過其來源授權；不遷移既有內容，不複製或回滾 Issue、Discussion、IAM、活動及證據。

<a id="scope-4"></a>

#### Issue 生命週期、讀取與驗收

Issue 的清單視圖共用來源庫讀取契約。建立交易保存伺服器驗證的建立者與建立時間。建立、指派、結案、重開及新增留言更新活動時間，重送留言沿用原有時間。本文或留言的 `@{帳戶 ID}` 提及在寫入時核對帳戶存在且可讀來源庫，每則內容核對前 20 個不同帳戶。舊資料缺少建立者、活動或提及紀錄時保留未知，正常新寫入可補上後續活動。[清單入口](../../src/interfaces/app/pages/repository/issues/repository-issues.route.tsx) · [寫入交易](../../src/bootstrap/dependencies/repository/firestore/repository-issue.server.ts)

[Issue 領域模型](../../src/contexts/collaboration/domain/repository-issue.aggregate.ts)決定指派、關閉及重開。[協作決定](../../src/contexts/collaboration/domain/repository-issue-work-state.policy.ts)整合當前指派資格、事件版次與時間軸，持久化端在同一次交易記錄其結果。Discussion 的採納、取消採納、關閉及重開由[Discussion 領域模型](../../src/contexts/collaboration/domain/repository-discussion.aggregate.ts)決定。[問答關閉後的操作](#scope-10)與[回覆規則](#scope-11)見各節。

Repository 是資源的來源歸屬與協作邊界。Issue 使用穩定 ID 與庫內編號。現行個人／組織授權由平台 Session 對應，具有完整 Repository 讀權者可在未封存的庫開立 Issue，Triage 及以上角色可指派、關閉或重開。

驗收：同庫兩次並行送出同一建立意圖時只留下同一 Issue。新意圖分配不同編號。不具管理權時不能變更工作狀態。Project 收錄及解除不改變 Issue 的來源庫或識別。

公開網址採用 `/{owner}/{repo}`，REST 採用 `/api/repos/{owner}/{repo}`。User 與 Organization 共用 Username。名稱比對忽略大小寫，來源操作再核對當前 Owner、穩定 ID 與操作者的讀寫權限。未取得名稱時，應用程式可明確指定 `~{ownerId}/~{repositoryId}` 操作子資源。名稱查無結果時不猜測 ID。

Issue 和 Pull Request 共用來源庫的正整數編號。建立交易以既有最大編號為下界，並與資料及收據共同提交。重送時沿用原始結果。Discussion 和 Milestone 保留各自的編號範圍。

`GET /api/repos/{owner}/{repo}?ref=%231` 解析同庫引用。跨庫範例為 `?ref=acme%2Fother%231`。先核對當前儲存庫，再核對目標與工作項可見性。歷史 Issue 和 PR 如有相同編號且兩者皆可見，回傳 409，保留個別的類型網址。引用查詢是本平台延伸。

#### 容器操作與建立重送

容器驗收涵蓋個人所有者或有效組織 Owner 從清單建立、改名與刪除空庫。每次成功後重讀清單；改名保留 ID，重新載入仍顯示新名稱。非 Owner 寫入、重名、刪除仍含 Issue 的庫一律拒絕。刪除空庫後，清單與原 ID 的 Issue 查詢均無法取得該庫。

- 建立、改名後核對清單。改名保留庫 ID，重載仍見新名稱。
- 刪除空庫後，清單與原 ID 的 Issue 查詢均找不到該庫。

建庫、首次提交、空庫刪除與建立請求重送依[容器生命週期與意圖](#scope-25)判定。Project 的建立入口以操作者、選用的 Organization 與請求 ID 對帳，同一請求可重讀先前建立的專案。兩者的資源識別與重送結果屬現有契約。[Repository 建立入口](../../src/bootstrap/operations/repository/repository/repository-repositories.server.ts) · [名稱交易](../../src/bootstrap/dependencies/repository/firestore/repository-main.server.ts) · [Project 建立入口](../../src/bootstrap/operations/project/project/project-container.server.ts)

#### Issue 操作與工序模板

工序模板可手動輸入，也可由已登入的使用者從 PDF 或圖片擷取模板名稱及按順序排列的工序。[候選格式](../../src/contexts/collaboration/contracts/repository-issue-template-input.schema.ts)與編輯表單共用名稱 120 字、最多 50 道工序、每道 512 字的限制。辨識時可缺名稱或沒有工序，儲存時名稱及工序皆須有值。辨識結果只帶入編輯表單，確認儲存才透過[Repository Browser Adapter](../../src/contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-issue-templates.browser.ts)寫入個人模板庫；既有 Security Rules 保護本人資料及同意圖重送。[模板頁面](../../src/interfaces/app/features/repository/issue-template/repository-issue-templates.view.tsx) · [工序辨識入口](../../src/contexts/collaboration/adapters/inbound/functions/repository/issue/recognize-issue-template.functions.ts)

#### Repository Access 與頁面入口

Repository Access 的具名協作者路徑負責查詢、設定及撤除直接角色。內部 RPC 處理 `inspect`、預設權限及團隊授權。`inspect` 提供同一管理範圍的版本及可用團隊，異動先套用相同的存取檢查，再以提交時的版本決定是否接受寫入。[入口](../../src/contexts/collaboration/adapters/inbound/functions/repository/access/manage-access.functions.ts) · [用例](../../src/contexts/collaboration/application/repository-access-policy.command.ts)

交付與新增能力依[儲存庫驗收條件](repository.invariants.md)判定。

頁面定位、導覽及接線入口見[Repository 頁面與導覽契約](../../src/interfaces/app/layouts/repository/repository-main.route.tsx)。

#### 摘要可見性與所有權移轉

[設定摘要可見性](../../src/bootstrap/operations/repository/repository/repository-repositories.server.ts)後，訪客可從容器網址或[公開查詢](../../src/contexts/collaboration/application/repository-read-public-container.query.ts)讀取標題。頁面與 HTTP API 共用此查詢。查詢依來源可見性只回傳標題，未公開與查無資料共用同一結果。來源內容、收錄及成員資料維持原有授權。

Repository item addressing is published by [Repository](../../src/contexts/collaboration/contracts/repository-public.api.ts). Current owner, repository, item collection and positive decimal safe-integer number (no leading zeros) identify a route, not stable identity or authorization. Transfers return current locations; source reads/writes reevaluate access. Issue and Discussion retain detail paths; Pull Request retains its list query and fragment. App navigation passes unencoded route params to the router, not extra notification/search content.

[所有權移轉](../../src/contexts/collaboration/application/repository-transfer-repository.command.ts)要求操作者同時管理來源與目的所有者帳戶。保留來源身分、檔案版本及 Project Item，移轉後由新所有者決定是否重新公開。

#### Actions 與 Insights

Actions 預設列出執行紀錄。選擇工作流程後才顯示觸發條件，只有具執行權限且流程已啟用時才讀取分支。清單與詳情共用 Workflow Run 查詢。正式網址以 Owner 及庫 ID 定位；清單接受 Workflow 篩選，詳情以 Run ID 定位。在同一交易驗證來源庫的歸屬與讀取權。HTTP 接入解析資源與篩選並驗證 Session，Composition 注入 Firestore 讀取 Port，查詢依來源庫讀取權返回結果。UI 以登入主體、Owner、Repository 及 Run 或 Workflow 篩選定位快取。工作區收到存取變更時，以同一登入主體及 Owner 範圍刷新或重設。[HTTP Adapter](../../src/contexts/collaboration/adapters/inbound/http/repository/actions/read-action-runs.http.server.ts) · [查詢](../../src/contexts/collaboration/application/repository-read-action-runs.query.ts) · [Query Key](../../src/interfaces/app/features/repository/repository-query-keys.model.ts)

Insights 的七天用量依當下讀取權與可見流程目錄計算同庫 Run 數。目錄為空時顯示「目前沒有開放的業務工作流程」。Issues 的五種清單投影沿用議題讀取結果；清單與詳情共享操作授權。 [用量契約](../../src/contexts/collaboration/contracts/repository-actions-read-actions-usage.contract.ts) · [Issues 視圖](../../src/contexts/collaboration/domain/repository-issue-select-issue-view.service.ts)

<a id="scope-10"></a>

#### Discussion 與回答採納

Discussion 建立時由 Adapter 在配置編號的交易內讀取分類、驗證所屬庫。Domain 依分類格式判定能否採納答案，初始開啟、無答案、版本 1。

關閉問答凍結留言與反應。庫未封存時，具管理資格者仍可採納同討論未刪除的留言或取消採納。只更新答案指向與討論版本，保留關閉狀態、留言內容及留言版本。版本衝突在來源交易內拒絕。

具來源庫讀取權的操作者可依分類、標題或編號及開關狀態瀏覽討論，預設顯示開啟討論。發文、留言或回覆更新最近活動時間，來源交易保證留言與時間同時保存。缺少時間的舊討論按編號排序，首次新增留言後納入活動排序。

<a id="scope-11"></a>

#### 留言、反應與衍生 Issue

Issue 與 Discussion 的留言讀取保留已保存的作者、時間及穩定識別；缺少的歷史中繼資料保持未知，不回填。Issue 詳情依留言時間與當前來源庫已保存的指派、關閉事件及後續重開、解除指派、標籤、里程碑指派／解除事實呈現線性時間軸。來源狀態或分類交易原子記錄真正的轉移；不使用事件投遞執行歷史記錄，也不推測沒有可讀來源的舊歷史。Discussion 依同一討論的頂層留言引用呈現單層討論串，重送須符合原作者、本文及父留言。採納答案仍引用原留言。呈現不改變留言、回覆或採納的寫入政策。

留言異動須在未封存庫核對單筆版本。Discussion 關閉須先重開，已採納留言須先解除採納。Issue 工作狀態不限制作者管理留言。

- 作者仍具完整來源庫讀權才可編輯或刪除本人留言。未知作者、他人或已刪除留言不可自行異動。
- 管理者不能編輯他人留言。既有 write 或以上管理角色僅可經獨立審核移除操作刪除他人留言，來源交易須重驗資格。
- 刪除清空所有本文，保留穩定識別、刪除標記與回覆關係。管理移除另存操作者及移除標記。不得回覆或採納已刪除留言。原建立意圖摘要防止重送覆蓋編輯或復活留言。
- 活躍留言編輯保留最近 20 個實際被替換版本的原文、替換者與時間，依當前來源讀權查閱。顯示歷史缺失，不回填。修訂不推進 Issue／Discussion 狀態版本，來源寫入與活動時間共同提交。Issue 留言提及沿用既有讀權驗證。

Issue 與 Discussion 留言反應使用八種固定類型，同一留言、目前操作者與類型的關係唯一；新增、取消各有具名操作及冪等效果，須在同一交易確認來源庫讀權、未封存及有效留言。Discussion 關閉後反應唯讀；Issue 不受工作結案限制。讀取只投影各類型數量及目前查閱者自身反應，刪除後不揭露反應。反應持久化於來源留言的 commentReactions 子集合，不是新根資源；不推進留言版本或活動時間。Discussion 本文、留言及回覆沿用 [Issue 提及驗證](#scope-4)，修訂後採當次有效提及；不新增通知政策。Issue、Discussion、Wiki 共用禁用原始 HTML 與遠端圖片的 Markdown 呈現，編輯預覽不改寫原始文字。

Issue 可有本文及獨立留言。具完整來源庫讀權者可在未封存的庫留言，每筆留言綁定 Issue、操作者與請求識別；留言不推進 Issue 狀態版本。管理者從 Discussion 建立 Issue 時，由來源交易讀取討論標題、本文與穩定 ID，使用 Issue 的既有編號配置，保留討論、回答與原留言。討論詳情可重讀同庫衍生 Issue 的連結。

討論、留言與衍生 Issue 各自重驗來源授權。

<a id="scope-12"></a>

#### 建立 Issue 時的標籤複製

文件及其文字區塊可引用庫內標籤。從區塊明確建立 Issue 時，交易核對目前分支 HEAD、文字位置及分類權限，保留來源座標，僅首次複製文件與該區塊仍有效的同庫標籤聯集。後續互不連動。

從討論建立 Issue 時，在首次建立的交易內複製來源標籤指派。之後兩端可各自調整標籤；重送原建立請求會保留後續編輯。[GitHub 從討論建立 Issue](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-an-issue#creating-an-issue-from-discussion)

#### 具名單庫讀取

具名單庫讀取由該庫管理者授予既有 UID。首版範圍為庫目錄及可直接載入的庫摘要；子資源操作仍各自核對原有資格。具名授權有獨立版本，單庫撤銷只移除直接來源；移轉清除舊 Owner 的具名授權並使讀者快取失效。封存庫只可撤回既有直接授權。[設定入口](../../src/interfaces/app/features/repository/access/repository-named-access.view.tsx) ·

#### 庫內工作與活動

Issue 本文及留言每次最多解析二十個不同提及帳戶。來源交易確認可見性。Pulse 使用 UTC 日界，重關可增加事件數，同一 Issue 只計一次。[領域實作](../../src/contexts/collaboration/domain/repository-issue-mentions.service.ts) · [相關構件](../../src/contexts/collaboration/domain/repository-insights-pulse.service.ts) · [交易與驗收](repository.invariants.md#ports)

### 收藏契約

- **MUST** 收藏是 User 對 Repository 的關係，以穩定的 `userId` 與 `repositoryId` 識別。同一組關係至多有一筆有效收藏。收藏與取消收藏由 Repository 用例處理，重送與並行寫入須維持唯一性。
- **MUST** 寫入時以可信身分取得操作者，並檢查目標 Repository 的存取權。收藏不授予資源存取權。
- **MUST** Repository 提供收藏狀態、收藏數與個人的收藏儲存庫清單。清單、摘要與相關計數須遵守目前的來源授權，避免揭露不可讀的儲存庫。

- **MUST** Profile 熱門儲存庫依頁面主人擁有、查閱者可列出的庫排名，按收到的收藏數遞減，同分按名稱與穩定 ID 排序，最多六筆。僅可讀摘要的庫只揭露名稱，不揭露收藏數；可見名單中沒有可顯示的收藏數大於零時，標題使用 Repositories。

### 個人貢獻

Repository 以 Issue 的建立者與伺服器建立時間計算一次建立貢獻，涵蓋該人在其他所有者的庫建立的 Issue。缺少建立資料的舊 Issue 不計。過去一年與指定曆年都按 UTC 日界統計。[明細期間](../../src/contexts/collaboration/domain/repository-insights-period.vo.ts)取指定日或月與查詢期間的交集，包含起點、不含終點。年度總數、每日格子、月份摘要與明細依查閱者當前的 Issue 讀取權過濾。公開容器摘要或具名摘要權限不授予 Issue 活動讀取權。

#### 協作洞察

貢獻者頁共用當前查閱者、Owner 與庫的版本查詢及 Issue 建立統計。依 UID 合併 Issue 建立、本庫文件 Commit 與可讀 PR 建立次數，不重計繼承的提交或每份檔案。跨庫 PR 仍須兩端可讀。Fork 數僅指目前查詢可見的結果（最多檢查 32 個候選），套用搜尋與週別後重算。

貢獻查詢選填 `includeCommunity`。啟用時在同一唯讀交易核對來源與查閱者，只列仍具完整讀權的收藏者和庫級訂閱者，排除僅參與討論者；不回傳收藏分類或通知政策。各關係採完整讀取上限 500，超限拒絕不完整投影。收藏、關注與取消後依查閱者和庫重查。歷史貢獻者不要求仍在名冊內。

<a id="scope-18"></a>

#### Repository Location

「儲存庫位置」保留獨立頁面。[位置查詢](../../src/contexts/collaboration/application/repository-read-location.query.ts)以目前庫為 A，從使用者可讀的個人或組織庫選擇 B。伺服器在同一唯讀交易驗證兩端的 Owner 與完整讀權。公開或僅摘要權限不能查詢。交易結束才呼叫外部服務。查詢不會建立 Workflow、寫入打卡位置或修改圍籬。

- [位置規則](../../src/contexts/collaboration/domain/repository-location.vo.ts)優先採用已確認座標，兼容地址欄直接保存的經緯度。測距需要座標或氣象無法辨識縣市時，純文字地址交由 Google Geocoding 尋找唯一且完整的結果。Google Static Maps 使用兩端座標，地圖失敗仍可顯示球面直線距離。結果以公里表示，打卡換算成公尺。
- 開啟位置頁即依地址辨識縣市。有座標且地址未指明縣市時，以 Google Geocoding 反查臺灣行政區。中央氣象署只接收縣市。無法唯一判定時不預設地點。外部服務需設定 CWA_API_KEY、GOOGLE_MAPS_API_KEY（Geocoding、Static Maps），互動式選址另用 VITE_GOOGLE_MAPS_BROWSER_KEY。
- 經確認的中心獨立保存。關閉圍籬只移除半徑，清除地址才同時移除中心。既有無中心的資料不自動回填。舊 Tools 氣象與測距頁面、GET 協定已移除，位置頁僅提交儲存庫識別。

每個 Repository 保留一個主地址，另可儲存最多 19 個有座標的地點。主地址供既有氣象、測距和導航使用。各地點可獨立啟用一個打卡圍籬。地址文字與圍籬中心分開儲存。管理者先在「地址」選取地圖位置或輸入經緯度，再於「圍籬」啟用限制並設定正整數公尺半徑。變更地址文字時，須確認沿用原座標或指定新位置。圍籬啟用期間，設定頁會保留半徑，並要求先停用圍籬才能清除地址或座標。兩頁共用同一組地點與治理版本，版本過期時須重讀再編輯。既有以地址經緯度設定的圍籬仍可打卡。簽到與簽退在活動交易中讀取目前圍籬，要求定位精度範圍完全位於任一啟用的圓內（含邊界）。清除地址時一併清除座標。未啟用圍籬時保留原有打卡流程。[地址設定](../../src/interfaces/app/features/repository/location/repository-address-settings.view.tsx)

Issue 的 HTTP 資源由 Owner 與 Repository Name 解析到來源 ID，以庫內編號讀取單筆、留言、關閉與重開。建立與留言沿用請求識別，狀態切換沿用版本檢查，所有操作使用原有 Repository 存取政策。[API 路由](../../src/interfaces/routes/api/README.md)。應用內清單、詳情與寫入沿用現行具名入口及來源授權。HTTP 依資源定位、查詢與命令順序接入。詳情在來源交易內按 Repository ID 與 Issue Number 查找，對當前可讀的來源關係才投影摘要。[查詢契約](../../src/contexts/collaboration/contracts/repository-issue-resource.schema.ts) · [命令契約](../../src/contexts/collaboration/contracts/repository-manage-issue-input.schema.ts)

#### 個人收藏清單

收藏（Star）方便日後取用，關注（Watch）決定接收哪些通知。兩者都不授予存取權，協作者名單只顯示有效角色及授權來源。

Repository 擁有私人清單名稱，同名建立可安全重送。分類記錄在操作者既有的收藏關係上。取消收藏會同步移除該關係的分類，刪除帳戶會清理其清單。瀏覽其他人的 Stars 時，依觀看者授權取得可讀儲存庫，並略去清單名稱。語言篩選依現有檔案最新版檔名的副檔名辨識。

Wiki 重新命名與改版、Repository 可見性由 POST RPC 接入；當前頁面傳入的 subject、資源權限與版本均沿用各自的用例與持久化邊界。 [Operation 入口與行為驗收](../development/operations.md#傳輸入口與意圖的雙向對照)

Wiki 儲存原始文字。讀取目前或歷史版本與編輯預覽使用同一套 Markdown 顯示規則。原始 HTML 以文字顯示，圖片顯示替代文字，連結限 HTTP 和 HTTPS。JavaScript、TypeScript、JSON 與 Shell 程式碼區塊使用語法上色。[Wiki 入口](../../src/interfaces/app/features/repository/wiki/repository-wiki.view.tsx)

<a id="scope-20"></a>

#### Repository Activity 與具名關係

[群組打卡](../../src/contexts/communication/application/channel-group-check-in.command.ts)依綁定、啟用時間、在席與當前來源授權選出唯一儲存庫。依 LINE destination 和 event ID 去重，拒絕也留下結果。活動變更、事件、[收據](../../src/contexts/communication/adapters/outbound/persistence/channel/firestore/channel-group-interaction.server.ts)與待回覆工作共同提交，重送不再執行。

所有儲存庫在名稱旁提供 Actions 的手動簽到與簽退，從「自動化 → 打卡紀錄」查閱場次。[Human](resource.invariants.md#ports-3)判定資格與重送，Activity 在同一交易保存紀錄。個人庫（含 Fork）限本人，組織庫限具完整庫讀權的現行成員。Fork 依自己的歸屬與場次判定，同庫分支共用場次。個人庫不啟用組織的簽退審核或 LINE 群組打卡。查詢未完成或拒絕時不顯示操作。簽到記錄伺服器時間與可用位置，簽退配對同一筆簽到；未配對紀錄是已成立事實，不是未履行的出勤或工時義務。紀錄、配對指標、重送收據及事件在同一交易提交。`participation` 查詢按 Owner、目前授權及日期範圍，去重取得參與者，並按臺北簽到日期彙總活動日曆。[活動入口](../../src/contexts/operations/adapters/inbound/functions/workforce/activity/repository-activity.functions.ts)

有讀權的組織成員可在啟用能力的 LINE 群組為本人打卡。群組入口與 MINI App 共用來源授權、圍籬、活動交易及事件。群組簽退以操作者的進行中場次為目標，延遲抵達的指令不可簽退在指令之後建立的場次。[LINE 接入](../../src/bootstrap/operations/line-messaging/line-messaging-line-group-interaction.server.ts)

Repository Contributor 依可讀來源庫內 Issue 的 createdBy 與成果數量彙總。單庫查詢在同一讀取交易核對請求指定的 Owner 與操作者的讀權，歸屬不符回傳無此資源。[查詢入口](../../src/contexts/collaboration/adapters/inbound/functions/repository/contribution/read-contributors.functions.ts)

Profile Contribution Graph 依相同來源的建立日期統計。具名存取管理的 collaborators 清單由 IAM 對目前 Owner、組織成員及直接授權帳戶的有效讀權推導。上述查詢均不保存名單或統計副本。

Repository Participants 可在 Pulse 所選期間查閱。Issue 關閉與指派事件使用 actorId，歷史指派缺少操作者時不以接收者代填。活動事件只對目前 Owner 範圍內有活動讀權的查閱者生效。Issue 詳情則由來源 Issue 的作者、目前指派與留言作者推導 Participants。[Repository 查詢](../../src/contexts/collaboration/application/repository-read-pulse.query.ts) · [Issue 查詢](../../src/contexts/collaboration/domain/repository-issue-participants.service.ts)

個人及組織庫共用同一 Repository ID、定位與生命週期。直接角色與團隊角色由庫文件保存。IAM 以授權時的組織及 Repository 快照決定能力。直接摘要讀者、公開摘要及業務成果各自具備獨立的可見性規則。

Repository 事件與訂閱投遞工作同筆建立。排程以獨立游標每次輪巡最多 40 個待送識別，按待送數分配每筆至多 8 頁的配額，總計至多 40 頁，訂閱效果與工作刪除或分頁游標推進由同一消費交易提交。失敗或中斷的工作保留至下輪。

<a id="scope-21"></a>

### Repository Event Bus

需要獨立業務反應的命令，將狀態、穩定事件 ID 及各訂閱者的待投遞紀錄原子提交。訂閱者只在當次回呼使用交易範圍，持久效果與投遞確認原子提交。投影依來源庫當下讀權與事件發生時間計算，Run 和重試次數只用於執行追蹤。[公開事件契約](../../src/contexts/collaboration/contracts/repository-public.api.ts)

### 資源與活動範圍

Repository 的來源 Owner 為 User 或 Organization。Issue、Discussion、Wiki 各自屬於一庫，流水編號在庫及資源命名空間內唯一且不重用。更名或移轉保留穩定 ID，重新評估權限及同 Owner 導覽。封存拒絕來源異動並保留歷史，清理前核對保留義務。標籤、里程碑、引用與定位由來源庫管理。

每位全域 User 跨所有 Repository、Owner 最多一筆有效可配對簽到；歷史未配對紀錄不限制合法新場次。活動、伺服器時間、重送憑據及事件原子提交。簽到與簽退各嘗試一次定位；啟用圍籬時精度範圍須完整落在至少一個已啟用的圍欄內。座標只供有權本人及管理者查閱，禁止寫入公開摘要、事件或外部通知。移轉後新 Owner 只讀自己的打卡紀錄；移回原 Owner 可按當前來源讀權查閱原 Owner 歷史，但不能把舊世代紀錄當作當前可配對簽到。

Participants 由可見活動或 Issue 的作者、指派、留言推導；Discussion 詳情採已記錄的作者與留言者，PR 採作者、留言者與已提交審查者，僅受邀者不計入。依 UID 去重，不持久化名單。Participant、Contributor、Watcher、Star 與未接受邀請皆無法授予協作權。角色變更比對授權版本，在庫內交易重查能力。

Actions 的手動觸發、重跑與取消須先有核定的 Workflow 與執行權限。現行讀取範圍及後續啟用條件見 [Repository Actions 領域契約](#domain-actions-cases)。

Repository 的 Issue 持有證據關係。固定檔案版次由 [Resource.Information File](resource.model.md#domain-information-file-cases) 驗證。

**模組決策。** 保留容器治理與各來源資源。將跨庫 Issue 關係分為 Repository 內的具名模組，圖上的不變量與單筆 Issue 的狀態分別裁決；打卡場次與活動統計分開命名。庫內 Actions 與 Wiki 各有實際消費者，跨資源自動化、獨立保管及知識發布仍依候選章程啟動。[模組與交易](#model-7)

**能力與事實邊界。** 庫容器設定歸屬與存取範圍，Issue、Discussion、Wiki、File、Label、Milestone 及簽到簽退紀錄各維持自己的身分及狀態。跨庫 Issue 關係以來源／目標及圖版本判定；關閉或移轉單一來源資源按各自交易處理。 [領域模組](../../src/contexts/domain-map.md#domain-module-邊界審查) · [本域模型](#model)

Project 草稿轉正與同 Owner 跨庫後續工作，透過同一來源契約建立目的 Issue。Repository 保存 Issue、庫內編號、來源關閉事件和庫內 Workflow Run。Account 依關閉事實獨立決定成就。本人或組織直接 Owner 明示發起的[跨庫後續工作](#model-20)由 Issue 用例保存成功收據。一般委派、事件自動啟動與跨帳戶流程均未開放。[Repository 協作](../../src/bootstrap/operations/repository/repository-collaboration.server.ts)

Account 擁有群組設定。 [群組綁定契約](../design/line/SPEC.md)

#### Issue 內容修訂與來源事件

Issue 作者或當前 Write 角色可在可讀、未封存的來源庫編輯標題及本文；內容版次從 1 起獨立於工作版本及留言版本。相同版次的無變更意圖不產生修訂或事件，過期版次拒絕。實際修訂在共享 UnitOfWork 保存當前內容、不可變前版快照與 IssueEdited 事件及待投遞工作；詳情顯示最近 20 個前版。新提及帳戶先經來源可讀性核對，再交 Notification 收件匣決定通知資格。原建立意圖摘要保留，舊記錄首次實際編輯時取其原有內容，不批次回填。 [用例](../../src/contexts/collaboration/application/repository-edit-issue.command.ts)

#### 資源協作 occurrence

Issue 建立（含跨 Context 共用建立入口）、留言、重開；Discussion 建立、留言／回覆、採納答案；Pull Request 建立、審查請求／提交、留言及合併，在來源交易內保存 [協作事實](../../src/contexts/collaboration/domain/repository-collaboration-event.event.ts) 與待投遞。Issue 既有指派、內容修訂、關閉事實增補獨立協作版次，不改變既有消費者的業務序列。直接命令提交後嘗試有界投遞；外層交易建立的 Issue 由既有待投遞排程恢復。未變更或重送命令不重複建立 occurrence。Notification 收件匣自行決定收件人，不回寫來源狀態。

Repository Insights 的統計圖表使用已授權的既有版本、議題事件、討論、觀測及投遞投影。週／日提交以 UTC 與預設分支可達歷史為準；Pulse 保留本庫各分支新提交及目前可讀合併請求事件的原口徑。Frequency 分列文件新增、修改、移除次數及 Data 文字行數增減。移除量在圖上以負軸表示，資料表顯示非負數量。文字比較超出預算時，該週行數為未知，文件統計仍有效。未觀測區間保留 null；已知零值不視為缺失。流量每日不重複訪客不可跨日加總為唯一訪客。DAG 只顯示本庫真實父提交、Fork 篩選只作用於已獲授權的候選清單。

<a id="scope-25"></a>

### 統一治理契約：容器生命週期與意圖

共同目標與驗收依 [統一治理模型](../../src/contexts/domain-map.md#統一治理模型)。Repository 負責容器治理轉移，各依賴的業務處置由事實所有者決定。

| 契約         | 實作邊界                                                                                                                                                                                                                                                  | 尚待決策／限制                                                                                                                                                                                            |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RG-05        | 刪除前同一交易檢查來源保留事實；Content 的公告（含撤回）、Resource.Information 的 File、Revision，Finance 的費用、預算、撥付，以及歷史行程與對話日期紀錄均阻止空庫刪除。不刪除來源歷史。Actions Run 即使沒有版本狀態也阻止刪除。                          | 不從既有資料推定清除或更正授權；歷史孤立資料另行對帳，不回填。                                                                                                                                            |
| RG-05、RG-06 | 未配對簽到不阻止封存或移轉。封存維持唯讀，解除封存後同世代、仍具資格的本人可簽退。移轉不改寫簽到、簽退或位置，舊世代指標不再可配對；其他合資格儲存庫或新世代的合法簽到可替換失效指標，保留原紀錄。新場次及收據固定當前歸屬世代；MINI App 命令帶預期世代。 | 即時撤權不變；失去資格不得操作或查閱來源。未配對可保留為歷史，不新增異常結案或補登政策。                                                                                                                  |
| RG-06        | 單一 governanceVersion 保護名稱、描述、地址、封存／解除、移轉及刪除的競爭；不存在欄位時為 0。新正式設定表單固定開啟時的版本；交易仍核對當前資格及來源。授權、可見性、版本內容及歸屬世代各維持其既有獨立規則。                                             | 舊 API 未帶 expectedVersion 仍維持原契約，無法辨識其畫面過期；強制所有呼叫者帶版本需另行相容決策。                                                                                                        |
| RG-07        | 帶 requestId 的建立交易以 Actor + requestId 定位收據，內容摘要固定 Owner 與正規化名稱；收據、名稱保留與容器一起提交。相同意圖及原歸屬且仍有管理權時返回現行 ID／名稱；不同內容、撤權、刪除或移轉（含移回）拒絕。收據在刪除後保留，防止復活。              | 未帶 requestId 時不建立收據，也不追認同一意圖，同名重送若名稱仍被占用則回傳 `conflict`；表單在同一開啟期間以同名重試沿用 ID，不保證跨重新載入。收據不授權、不保存明文姓名或名稱，也不設可導致復活的 TTL。 |
| RG-08        | LINE 簽到簽退以一次共用 UnitOfWork、同一來源資格快照及綁定世代判斷；活動、收據、事件、群組紀錄和回覆工作同筆提交，提交後才投遞。                                                                                                                          | 未核定的補登或更正、已承諾行程／財務案件的封存或移轉續辦規則不由容器自行決定。                                                                                                                            |

#### 簽到簽退與重送

簽到簽退收據只對帳已接受意圖，先核當前授權及預期世代，再比較請求指紋；封存不否定已成立結果，僅拒絕新寫入。新收據保存世代與指紋，含動作、目標場次或群組時間及定位；缺少世代或指紋時拒絕對帳。舊移轉收據無目的世代時無法證明目前狀態屬該次結果，安全拒絕對帳；不重新執行。

現行能力是 Check-in / Check-out（簽到簽退），不是出勤管理。簽到及簽退的時間差只是兩筆觀測的間隔，不認定工時、到勤、缺勤、班次、薪資或履約。沒有簽退的紀錄保持未配對，不應阻塞容器治理。封存後不接受新簽到或簽退；已成立收據仍依當前資格及世代對帳。若恢復同世代資格，可按當前圍籬及配對規則簽退。移轉後即使返回原 Owner，舊世代仍不可補配對。每位 User 的唯一 `activeCheckIns/{subject}` 指標負責跨庫並行競爭與當前來源配對；Session 歷史仍歸屬原庫及 Owner。跨庫簽到在同一交易重新核對指標來源資格與世代；有效且未封存的來源阻止其他庫簽到。來源封存、撤權或移轉時，合資格的新場次可替換失效指標，不偽造簽退、不改寫歷史；若尚未被替換，解除封存或恢復同世代資格可恢復配對。其他庫只取得本人 `activeElsewhere` 布林值，不揭露來源 Owner、庫、位置或場次。缺失世代的紀錄不能用於配對。

現行簽到使用全域 `activeCheckIns` 指標，不建立舊庫內 `active` 集合。不得假定目標資料庫為空。若存在舊庫內指標，須先另行確認資料切換與保存義務，不得推定簽退或重建歷史。

#### 容器依賴、首次 Push 與空庫刪除

依賴分流：Issue、Discussion、Wiki、有效 Label／Milestone、活動歷史與已使用版本保留；知識條目的固定證據由 Resource.Information 保留；跨庫後續工作已成立的兩端 Issue 由各自來源保留。Project 導覽及 Notification 收件匣訂閱沿既有具名來源操作解除；Content／Conversation 沿既有來源存在性、歸屬世代、權限及政策期限失效，不以刪庫權限清除其事實。Finance 的移轉及歷史預算仍依原來源契約，不由 Repository 更改金額、返還或核銷。上述相依性推論適用合法寫入資料，不保證既有異常孤兒資料完整性。

一般庫、Fork 與 Template 依領域層的 `RepositoryCreation` 計畫，由同一建立入口原子保存容器、名稱保留及版本狀態。只有一般新庫從一個未提交的 `main` 開始，HEAD 為 null，提交數為零。建立收據依 RG-07 處理。Fork 保留來源分支的可達歷史；Template 以選定的預設分支快照建立獨立的 Root Commit。

首次 Push 須有當前寫入資格、庫未封存、目標為 `main`、Expected HEAD 為 null 且內容不是刪除。競爭首推只允許一個 Root Commit。同一有效 Push 意圖重送時回傳原收據。顯式初始化建立空 Root Commit。兩者都更新原分支的 HEAD，保留分支建立者與時間。既有 File／Wiki 不納入初始快照。舊容器與需有實際 HEAD 的操作依[版本模型](#model-11)處理。

空庫刪除須先通過 RG-05 的保留檢查。未變更且尚無提交的初始 `main` 可隨空庫移除。顯式初始化的空提交仍須保留。

#### Discussion 分類與公告

Discussion Category 的 announcement 格式依 GitHub 公開政策限制 Repository 目前具 Maintain／Admin 資格（含有效 Owner）的操作者發布，讀者仍依原 Discussion 留言授權互動；公告不採納回答。公告發布版本獨立於討論與留言狀態；具目前來源 Maintain／Admin 資格可修訂及終止撤回（本產品的版次化撤回治理）；普通 Write 仍可管理分類與一般討論。撤回不等同 Discussion 關閉：撤回後詳情、全域清單、通知來源與分類關係停止揭露，保留原始來源記錄與已成立的 Issue。Account 依當前來源世代與發布版本保存個人已讀；Content 的獨立公告仍由 Content 持有，未進行歷史資料遷移。Discussion Query 回傳當前 UI 能力快照，所有寫入仍在來源交易重新驗權。[GitHub 公告格式](https://docs.github.com/en/discussions/managing-discussions-for-your-community/managing-categories-for-discussions)。

#### Snapshot inventory 觸發條件

Snapshot inventory 的自動觸發支援 Owner 版本化設定、每日 UTC 03:00 時段及來源 Issue 結案；以現有 Run、來源授權及事件投遞交易實際執行固定 Snapshot。部署與排程頻率仍依既有 Cron 設定；[規則](#domain-actions-cases)。

#### Milestone 期限提醒

Milestone 的期限提醒引用目前未結且未封存庫的來源日期；Account 管理個人訂閱、送達與已讀，不改寫 Milestone。

#### Activity 場次查詢

Activity 的 list 可帶 sessionId，依現行庫讀權及本人身分精確查詢，不受最近 50 筆限制。簽退進度由頁面組合 [Finance](resource.invariants.md#domain-financial-governance)，Activity 不保存財務狀態。

<a id="scope-32"></a>

### 協作收件匣與關注

收件匣以接收者、儲存庫、來源種類及穩定資源識別管理一條 Thread；Issue 沿用原識別，Pull Request 與 Discussion 以各自命名空間隔離。Repository 保留每次指派，透過既有 Event Bus 重試投遞。符合訂閱條件且版本較新的指派將通知串設為未讀、未處理，保留儲存狀態。相同與較舊版本保留既有狀態。

收件匣（Inbox）顯示未處理的通知串。已儲存（Saved）與已處理（Done）分別依各自旗標選取，可同時包含同一通知串。伺服器依接收者、檢視及儲存庫查詢，使用事件時間與 Thread ID 排序並分頁，逐頁以目前來源授權解析明細。搜尋同時比對來源編號、標題和儲存庫名稱，依可選的新舊順序跨頁查詢。儲存庫側欄顯示目前授權可見的未處理通知串總數，與頁碼和搜尋無關。批次操作逐筆授權後在同一交易提交。[設計與歷史合併規則](../design/collaboration/notification-threads.md)

操作契約見[讀取收件匣](../../src/contexts/communication/application/notification-read-inbox.query.ts)與[更新個人通知狀態](../../src/contexts/communication/application/notification-set-notice-state.command.ts)。

個人收件匣消費下列 Repository 來源事件。LINE 群組通知另消費 Repository 的 `IssueClosed` 公開事件，由 Channel 提供群組綁定、Repository 判定派送資格，再由 LINE 出站 Adapter 投遞。[事件協作](../../src/contexts/README.md#具名跨域契約)

Repository Watch 與個別資源訂閱依下節的接收者及來源規則驗收。

<a id="scope-33"></a>

#### 訂閱與派送

接收者在 Inbox 可切換個別資源訂閱；指派、提及、參與及審查理由建立資源訂閱，僅因 Watch 建立的 Thread 不會自動訂閱該資源。取消資源訂閱會停止接收後續更新，保留已讀、已儲存與已處理狀態。恢復訂閱後只接受自恢復時刻起發生的事件。訂閱狀態異動重查接收者及來源可見性。

Repository Watch 由 收件匣以 UID 與 Repository ID 的唯一組合保存政策及生效時間。Participating 不保存庫級訂閱；All 接收已接通的所有種類；Custom 選擇 Issue、Pull Request、Discussion。舊布林關注維持 Issue 關閉範圍，未經本人變更不擴大。相同政策重送保留起點，政策改變開始新窗口；取消只移除本人庫級訂閱。Watch 只提供本人庫級訂閱政策；歷史活動由 Repository Pulse 呈現，實際通知由個人收件匣呈現。

通知管理及個人篩選屬於 [Notification](notification.model.md#domain-inbox-cases)，Repository 保有來源授權。

<a id="scope-34"></a>

### LINE 群組通知

來源庫或帳戶刪除時，同交易清理關聯。事件重送只產生一次通知，發送與開啟時都重驗來源可見性。

Issue 關閉的群組通知只派給明確綁定、公開且未封存的組織來源庫；離群、解綁、移轉、封存或改為私有後重查尚未派送的工作。群組成員資格、Star、指派與活動均無法授予資源權或推定 Watch。部署驗收以實際簽章、Channel、Cron 與真實群組送達為證。[派送與測試](../development/integrations/line/group.md)

新增通知原因須有具名來源事件、可解析收件者、去重依據與撤權後讀取規則。已接入的指派與關閉依[操作表](repository.invariants.md#ports)驗收。

**Project 活動通知（候選）** 待確定來源事件、需行動的收件者、訂閱及通知量政策。Project 提供已提交事件，Notification 收件匣記錄理由、Thread 與派送。按事件與收件者去重，派送前及開啟時逐端重驗來源和關聯 Issue 讀權。入匣與 Project 管理資格不擴張披露。

#### 內容提及第一切片

消費 Repository 的 IssueEdited 時，Notification 收件匣針對新提及、非操作者且仍存在、可讀來源的接收者更新同一 Issue Thread；重送不重設旗標。指派版本與內容提及版次分開比較；通知排序時間不倒退。兩種原因皆遵守停收與恢復訂閱的時間界線，並保留儲存狀態。收件匣標示最近來源活動原因，舊資料缺少 reason 時視為 assignment。既有提及與指派消費者保留獨立序列。 [用例](../../src/contexts/communication/application/notification-receive-issue-mention.handler.ts)

#### 協作頁面按需重讀

具名查詢持有當前授權及覆蓋範圍。依[視圖規範](../design/repository/reactive-views/README.md)，本機命令依受影響來源合併重讀，遠端變更透過重新入頁、前景恢復、重連或手動刷新取得。停留期間不保證自動更新。身分與權限異動仍由獨立帳戶機制處理，所有讀取必須重新驗權。

#### 協作事件與主動入匣

| 來源         | 已接通的事件                           |
| ------------ | -------------------------------------- |
| Issue        | 建立、留言、指派、本文修訂、關閉、重開 |
| Pull Request | 建立、審查請求、審查提交、留言、合併   |
| Discussion   | 建立、留言／回覆、採納答案             |

來源交易提交事件與待投遞工作，不在來源交易內寫入大量通知。Notification 收件匣按直接理由、既有參與、資源訂閱、Watch 分頁收件者；同頁最多 20 個候選，去除操作者及相同來源 occurrence 的重複效果。指派沿用既有指派政策；Issue 修訂提及與指派的既有直接消費者不重複入匣。參與依事件當時的作者、指派、可辨識的既有留言／審查事實，不包含瀏覽與收藏。每頁重驗帳戶、來源讀權與訂閱窗口；PR 需兩端可讀。頁游標及通知效果同筆消費交易提交；中斷從已提交游標恢復。未送達工作由現有排程重試，不回填歷史事件。PR 本文提及尚未接入；Ignore、Release、個人外部推播不在此範圍。

未篩選的收件匣首頁另顯示 [Finance](resource.invariants.md#domain-financial-governance) 本人最近 10 筆簽退決策，按決策時間排序並顯示目前狀態。此區不建立 Thread，不影響未讀數或 LINE 投遞。

### 文件工項與批次位置

- **MUST** 依明選的非空文字與去重後的標籤建立草稿，每一份副本取得新位置，保留原模板文件與位置組成的識別及本次選定的標籤 ID。
- **MUST NOT** 依文字、順序、金額或單位推定工作、回填歷史或自動建立 Issue。
- **MUST** 建立 Issue 時由已授權且符合 HEAD 的文件解析對齊資料，重送沿用原建立意圖。
- **MUST** 只在來源仍可讀、同庫標籤有效且該 Issue 仍有該指派時對 Project 提供對齊座標。

<a id="scope-39"></a>

### 工序建議與關係查詢

- **MUST** AI 原文工序建議只讀取本人明選的同庫當前 HEAD 文字位置。呼叫前和回傳前分別核對讀寫資格、未封存、Owner 世代與來源。外部呼叫在交易之外，禁止自動重試。
- **MUST** AI 原文工序候選只接受工作或混合列中可核對的原文字串。費用、屬性和不確定列允許零工序。辨認費用與單位、數量欄時忽略全半形差異，核對原文和採用時保留原始字串。建議與採用均不建立工作、修改文件或推導先後關係。
- **MUST** 圖與問答只使用當次雙端可讀的明示關係。阻擋來源指向受阻工作，父議題指向子議題。僅雙端明確開啟的阻擋邊計入未解除阻擋。不得以未知狀態推論開啟或完成。

- **MUST** 歷史候選只採同庫同分支、可核對原始模板與來源提交、其他位置已完成的工作。當前位置已開立的同名工序須排除。採用僅修改草稿，與原文摘錄分開標示。
- **MUST** 專案關係投影只在同一授權交易內交付兩端都可讀且實際歸屬相符的關係。檔案證據重新解析固定版次。未確認的開啟狀態不得延伸阻擋路徑。

<a id="scope-40"></a>

### 定位與活動的演進範圍

Location 提供庫位置與圍籬設定，Human 判定簽到、簽退、圍籬及配對，Activity 保存結果。原 Repository.Geofence 拆分提案未啟用。單數 Action 仍是候選意圖模型，Actions 保留自動化。[Human](resource.model.md#cases)獨立記錄移動與休息，不推算出勤義務、薪資或給付。見 [階段條件](#cases-8)。

<a id="scope-41"></a>

### Content

- Repository.Content 持有公告。Channel 持有群聊證據與確認事項，Notification 裁決摘要，Repository 提供來源授權；Resource.Information 持有固定檔案版次。
- Resource.Information 持有知識條目；固定檔案版次 （提供證據）→ 知識條目；知識條目 → 保存驗證與發布決定。

Tools 的協作公告直接使用 Repository Discussion 的公告分類及版本化操作；Content 的獨立發布公告仍保有個人收件匣、來源引用、版次與撤回契約。未核定歷史資料移交，不自動將既有 Content Announcement 轉為 Discussion。
現行子域「受治理的內容資產」，首批承擔獨立文字公告的發布與撤回。來源 Repository 的個人本人或組織直接 Owner 具有發布與撤回資格。具來源完整讀權的 Actor 可讀已發布公告。

個人收件匣集合帳戶目錄與直接授權的來源公告，逐來源重查完整讀權及歸屬世代。Account 依 User、來源及當前版次保存已讀。個人核銷收據由 Resource.Information 固定版次，與 Financial 草稿參照在同一交易提交。

庫內原檔及其固定版本由 Resource.Information 的 [file 模組](resource.model.md#domain-information-file-cases) 持有，透過來源 Repository 每次重查資格。Wiki、Discussion 與 Account Gist 由各來源持有。群聊公告依對話來源與審核版次驗證。

儲存庫 Owner 明示授權並告知後，有效群組政策中的新 LINE 附件可匯入庫內 File。原始下載與發布前重驗來源及綁定；已提交檔案依 Resource.Information 與儲存庫權限查閱。[啟用方式](../development/integrations/line/conversation.md#群組文字與已確認事項)

#### 擴展與生效條件

獨立跨用途保管須先確認用途、保管方、來源許可、版次引用、讀者、保存期限、保留承諾及清除權；衍生物回指來源與版次，撤權即停止揭露。新增保存承諾與開始清除須在同一資產邊界競爭。公告的擴展發布角色、審核、置頂及期限另依具名需求核定；不得從現有公告或附件解析權推導一般保管權。

庫內 File 移交後沿用 files、fileRevisions 集合、文件識別、物件路徑、資料形狀、固定引用與下載協定；維持單一寫入實作。跨域消費透過 Resource.Information 具名入口，在適用交易內查核固定版次與來源授權。

<a id="scope-44"></a>

#### 群聊與證據

[Channel](channel.invariants.md#ports-2) 持有群聊政策及來源證據。Repository 重驗來源庫資格，獨立裁決公告與工作採納。

<a id="scope-45"></a>

#### 對話日期與提醒

[確認日期與提醒](resource.model.md#scope-5) 沿用來源版本。Repository 的 Milestone 與排程操作各自判定期限。

<a id="language"></a>

## 業務用語

### 核心詞義與易混淆概念

| 詞彙              | 適用語意                             |
| ----------------- | ------------------------------------ |
| Issue 工作        | 可獨立追蹤及關閉的來源事實。         |
| Action 意圖       | 要求來源裁決的操作。                 |
| Activity 活動     | 可供授權讀者觀測的成立結果。         |
| Run 執行          | 流程的一次執行，仍須取得各來源結果。 |
| Announcement 公告 | 經來源採納、可獨立撤回的發布內容。   |

### 用語對照與操作語境

儲存庫識別 → Owner ID 表示當前歸屬；儲存庫識別 → Repository ID 跨更名與移轉維持穩定；Repository ID 跨更名與移轉維持穩定 → Issue number 僅在庫內 Issue 命名空間有效；issue.closed 代表來源工項已關閉 → 個人成就另有條件；issue.closed 代表來源工項已關閉 → 通知送達另有條件。

Discussion Reply 是同一 Discussion 內指向一則頂層留言的回覆。父留言 ID 與被採納答案 ID 各自表達不同關係。Comment Reaction 是同一留言、Actor 與固定反應類型的唯一關係，不是新留言或內容修訂。Comment Revision 是單筆留言目前本文的並行控制版次，不是 Issue 或 Discussion 的狀態版本；刪除標記保留識別、移除者與回覆關係，但不保留可讀本文或舊文。Comment History 為活躍留言最近 20 個已實際保存的被替換版本，不將缺失歷史當作已保存。

- Repository 是資源的來源容器及授權範圍。
- Issue 是 Repository 內可指派、可追蹤的工作。[結案原因](../../src/contexts/collaboration/domain/repository-issue.aggregate.ts)使用 `completed`（完成）、`not_planned`（不計畫處理）或 `duplicate`（重複）。三者都表示已關閉，只有完成符合首次完成成就。工作版本、內容版次及單筆留言版本各自檢查。
- Issue Template 是供個人保存的工序標題清單。使用者可在「模板」管理清單。 [模板入口](../../src/interfaces/app/features/repository/issue-template/repository-issue-templates.view.tsx)
- Project Item 以穩定 Issue ID 參照來源工作。

- Discussion 是以 Category 組織的討論。答案是討論內被採納的留言。
- Wiki 是庫內文件區，Wiki Page 是可編輯與定址的頁面。
- Issue 的檔案證據引用 [Resource.Information File Revision](resource.model.md#domain-information-file-cases) 的既有固定版次。
- Label 是庫內可多選的分類。Milestone 是庫內具期限或狀態的工作目標，每筆 Issue 同時至多指向一個 Milestone。
- Reference 以來源 Repository 與穩定資源 ID 定位；顯示編號仍須連同資源路徑命名空間使用。

- 容器公開摘要包含顯示標題。Owner 依版本變更可見性，私人是初始狀態。

- Actions 是 Repository 的自動化能力與頁籤。Workflow 定義一次可觸發的工作流程，Workflow Run 記錄一次觸發與採用的 Workflow 版本。IAM Action 表示待授權的操作。 [Actions 規則](#domain-actions-cases)

- Question 是可採納答案的 Discussion 分類格式。Answer 是該討論選定的留言引用；採納答案與關閉討論是獨立操作。

庫內工作與活動的實作語意及來源規則見[業務模組](../../src/contexts/collaboration/domain/repository-issue-mentions.service.ts)與[章程](#scope)。

Repository Participants 是本平台的活動投影。Collaborator 取自目前有效授權，Outside Collaborator 另要求組織外身分與直接協作授權。撤權不刪除活動或 Issue 成果。

**CheckInSession（簽到簽退紀錄）**是某人已成立的簽到與可選的同世代簽退，未配對並非待履約義務；時間差不是工時。**ActiveCheckIn（當前簽到指標）**以全域 User 為唯一鍵，跨庫與 Owner 定位最多一筆有效場次，不是位置追蹤或歷史紀錄。有效配對資格的終止不證明物理離開，失效指標可依章程被替換，不補造簽退。Pulse 中的「活動」亦可指一次 Issue 關閉。

**Issue Relation Graph（Issue 關係圖）**管理 Issue 間的父子及阻擋關係。關係具有端點、種類及方向，來源庫定位與查權，圖版本序列化同種關係的競爭修改並保護全圖規則；Issue 版本保護指派、關閉及重開等單筆狀態。

**Workflow Run** 記錄庫內流程一次執行。**跨庫後續工作收據（Follow-up Run）**記錄已關閉來源 Issue 的具名意圖與成功建立的目的 Issue。**個人成就**是 Account 對當事人的授予事實。後續工作須明示發起，Issue 關閉本身不會建立目的 Issue。

RepositoryCreation 是成立容器與版本狀態的完整領域建立計畫；Repository Reference 只識別既有容器，不具建立語意。VersionState 是來源 Branch Directory、Commit History、Tag、Pull 及 Fork 的有界版本模型，不是 Port 或讀取投影。

Commit 是一次不可變的版本化內容 Snapshot；Parent Commit 是直接父提交，Root 沒有父提交，三方合併產生的提交有兩個父提交。Branch 是庫內命名的分支；新建庫已有預設 main，HEAD 為 null 的 Unborn Branch（未提交分支）不代表存在 Commit。Push 核對預期 HEAD；首次提交建立唯一 Root，後續為快轉候選。Fork 是獨立 Repository 的衍生譜系，不複製即時業務狀態。Pull Request 固定來源與目標 HEAD 並提出整合意圖；Merge 可快轉時沿用來源提交，分歧時依共同祖先與文件衝突判定能否三方合併。Data document 是獨立版本化文件，格式為純文字、JSON 物件、JSON 陣列或區塊文件，邏輯 ID 在同一譜系保持穩定，不是既有 File／Wiki 資源。Fast-forward 只接受目標 HEAD 的後代；跨庫接受時在目的庫保留合法複製的不可變歷史。詳見[最小模型與正式操作](#model-11)。

Issue Content Revision 是標題／本文的來源版本；它不是指派、關閉或留言序列。IssueEdited 是實際內容變更成立的來源事實。

Workflow Trigger 是 Workflow 的啟動條件（手動、每日時間槽或具名來源結案事件），Workflow Run 是實際執行紀錄；不以 Project Iteration 代替觸發。Announcement Format 是 Discussion 的協作公告格式；Publication Version 與討論開關及留言版本分立，Withdrawal 終止來源披露。Content 的獨立公告不因此移交。

### 收件匣與訂閱

Thread 的 version 對應來源指派版本。subscribedSince 記錄恢復訂閱或由僅關注轉為個別訂閱的接收起點。Watch 的 since 則屬一對 User 與 Repository。Read、Saved 與 Done 可分別設定。

| 詞彙            | 在此上下文的意義                                                                                                                  |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Assignment      | Repository 記錄的指派變更，包含來源 Issue、版本與接收者。                                                                         |
| Notification    | 特定接收者因來源事件而取得的收件匣項目。來源通知在既有讀取契約以 `AssignmentNotice` 表示，接收者設定的狀態以 `NoticeState` 表示。 |
| Thread          | 同一收件者、儲存庫及具種類的來源資源通知歷程，以穩定 Thread ID 進行單筆與批次操作。                                               |
| Subject、Reason | 來源資源與接收原因：指派、提及、參與、資源訂閱、Watch、審查請求。                                                                 |
| Read（已讀）    | 接收者的閱讀標記，可手動設定，不授予來源讀權。                                                                                    |
| Saved（已儲存） | 在「已儲存」檢視保留通知串，與處理狀態獨立。                                                                                      |
| Done（已處理）  | 將通知串移出收件匣，保留閱讀、儲存與訂閱狀態，不改變來源工作事項。                                                                |
| Watch           | 使用者針對 Repository 的關注設定。                                                                                                |
| Subscription    | 使用者針對特定資源的訂閱關係。                                                                                                    |

資料歸屬、已接通的原因與驗收入口見 [Context](#scope)。

**候選派送群組**是事件發生時符合條件、可排入工作的群組。**可派送**還要求工作執行時同一版綁定與有效來源；**平台接受**由實際傳輸結果決定。

**Thread 訂閱（Thread Subscription）**控制後續來源事件可否重新開啟該通知串，其恢復時點是接受新事件的起點。**Repository Watch** 是收件者對來源庫的另一個訂閱，鍵與生命週期各自獨立。

Mention 是來源內容新增的有效提及原因，收件匣獨立決定接收；同一 Issue Thread 的指派與內容提及序列不可互相比較。

<a id="language-4"></a>

### 操作意圖與活動事實

Action 是請求，Activity 是已接受並提交的事實。下表使用領域名稱，傳輸字串以 [契約](../../src/contexts/operations/contracts/workforce-activity.schema.ts) 為準。

| 意圖          | 成立事實        | 語意     | 狀態                                 |
| ------------- | --------------- | -------- | ------------------------------------ |
| `CheckIn`     | `CheckedIn`     | 簽到     | `check-in` → `activity.checked-in`   |
| `CheckOut`    | `CheckedOut`    | 簽退     | `check-out` → `activity.checked-out` |
| `StartTravel` | `TravelStarted` | 開始移動 | 候選                                 |
| `EndTravel`   | `TravelEnded`   | 結束移動 | 候選                                 |
| `StartBreak`  | `BreakStarted`  | 開始休息 | 候選                                 |
| `EndBreak`    | `BreakEnded`    | 結束休息 | 候選                                 |

上述移動與休息為舊提案的候選名稱。現行操作見 [Human](resource.invariants.md#ports-5)，不發出上述候選事件。拒絕不產生成功事實，命中既有收據不再發出事件。

### Content 統一語言

公告 Announcement，Owner 明示發布的獨立文字資產 → 公開 Published，生命週期內供具完整來源讀權者查閱；公開 Published，生命週期內供具完整來源讀權者查閱 → 撤回 Withdrawal，終止披露並保留識別與版次；檔案 File，Content 持有庫內原檔 （追加版次保持檔案識別）→ 檔案版次 File Revision 不可變；檔案版次 File Revision 不可變 → Issue、Finance 或知識條目固定引用；檔案版次 File Revision 不可變 → 來源庫當前讀權決定可見性。

協作公告可依 Repository Discussion 的公告格式演進；Content 的獨立公告在版本、撤回及讀取資格等價且完成所有權移交驗收前仍保留。

#### 群聊與證據

以下為 [Resource 來源用語](resource.model.md#language) 的協作對照。

**收集政策**是可追溯且有期限的群組、資源、用途、授權、告知與篩選條件。**排除**表示不將內容納入長期處理；**終止狀態**涵蓋收回、刪除及到期，晚到事件不可回復內容。 [群組訊息治理](../design/line/SECURITY.md)

**Conversation** 是指定 LINE Bot 與群組在核准政策期間內的訊息快照。**進度**以已收集及已涵蓋訊息數表示。**引用**是摘要主題引用的來源訊息 ID。**增量摘要**將已驗證的既有主題與新增訊息交給提供者，來源內容變動會使舊摘要失效。

**群組工具事項**是由已確認、仍在有效政策內的訊息或候選讀出的事項。來源種類、來源 ID、版本與政策 ID 共同決定確認來源。日期用於月曆、時間軸及判斷是否到期。**摘要選取**依群組政策時區的曆日篩選仍未結案的事項，派送另須有效訂閱；實際送達由 LINE 派送紀錄判定。**附件中繼資料**限於類型與檔名，須由收集政策明確啟用。

**AI 候選**由同一個政策範圍內一則或多則有效原文支持，包含標題、類型、可空日期和可空負責人。**候選版本**是人工決策的前置條件。**確認**使該候選進入 Tools 投影，**修改**產生新版本，**拒絕**結束把關。模型提出的改期或補充需重新把關。

**媒體來源**是附有 LINE 訊息識別、附件類型與原始標籤的群組訊息。**解析文字**是同一來源可供人工核對的 OCR、檔案文字或逐字稿。**待解析**阻止依舊證據確認，**就緒**使來源可供候選引用，**排除**保留狀態且不提供候選證據。

**媒體問答授權**是政策管理者在自身提問中使用就緒解析文字的用途。**來源重試**是依已核准政策世代再次處理尚未完成的來源。

**結案**是當代已確認待辦或提醒的完成時間。**每日時間槽**對應一個 UTC 摘要窗口與一次本人派送，訂閱版本決定該工作是否仍可執行。

**交互事件**定位收到的渠道輸入，可能被忽略或重送。**已確認事項**以 origin 區分明示訊息與模型候選，前者由訊息時間定位版本，後者由候選修訂定位。**摘要時段**是訂閱的 UTC 交付窗口。

**候選欄位（Candidate Fields）**描述一次提案或審核的欄位值；**候選提案（Candidate Change）**帶來源與目標意圖。兩者經輸入契約校驗，人工決定仍須核對快照中的候選版次和來源。

**政策 ID** 標識一次收集授權，**候選版本** 標識一次審核內容，**訂閱版本** 標識一次每日摘要設定。**採用**是目的領域獨立發出的命令，正式狀態以目的所有者提交為準。

#### 知識條目

| 詞彙              | 語意                                           |
| ----------------- | ---------------------------------------------- |
| 主張 Claim        | 需維持可核對的一段固定陳述。                   |
| 驗證 Verification | 有權 Owner 對固定主張與其證據的明示決定。      |
| 發布 Publication  | 允許有完整來源讀權的人查閱仍具有效證據的主張。 |

### Issue 指派與參與

目前指派對象取自 assigneeId。參與者為建立者、目前指派對象及留言作者的非空識別碼聯集，去重後按識別碼排序。歷史指派事件的操作者另依事件記錄判定。兩者都不授予讀權。

<a id="model"></a>

## 模型與生命週期

### 能力與一致性邊界

| 能力                      | 模型依據              | 不變量與驗收條件                       |
| ------------------------- | --------------------- | -------------------------------------- |
| Repository 歸屬           | 穩定識別與 Owner 世代 | 移轉後重新授權，庫內編號只在原範圍解析 |
| Issue 工作                | 工作狀態與內容版次    | 修改內容不重寫工作生命週期             |
| Issue relation graph 關係 | 兩端、方向與圖版本    | 同時驗證端點及圖限制                   |
| Content 公告              | 來源引用與公告版本    | 撤回停止披露，保留識別                 |
| Actions 流程              | Run 與 Attempt        | 重試不替來源建立第二次效果             |

以下依[章程](#scope)區分來源與衍生結果。驗證時固定身分及版本，分別比較成功、拒絕和重送後的狀態。

### Internal visibility — migration state

The approved Internal visibility laws are REPO-VIS-01–05. The current domain permission probe accepts subject-bound enterprise qualification and a visibility snapshot pinned to the owner's enterprise affiliation generation. Internal contributes Read only and does not publish the public summary. Existing boolean visibility retains its summary-only meaning. This is not an enabled product capability: persistence, visibility commands, list queries, transaction-scoped qualification, transfer and end-to-end verification remain required before activation. No historical records are migrated.

### 聚合與資源歸屬

以資源與具名能力定位業務。每個來源依自己的不變量決定交易邊界，庫內資料不共用單一聚合。Scope 值不能證明當前歸屬。

- Repository 資源容器 → 穩定庫 ID 識別，名稱與 Owner 共同定位；穩定庫 ID 識別，名稱與 Owner 共同定位 （移轉）→ 庫及庫內資源身分不變；庫及庫內資源身分不變 → 重驗兩端管理權、舊授權與公開性。
- Repository 資源容器 （封存）→ 限制來源命令；Repository 資源容器 → 單庫直接角色與團隊世代；單庫直接角色與團隊世代 → IAM 計算有效權限。

[團隊授權](../../src/contexts/collaboration/domain/repository-grants.policy.ts)接受本組織團隊與 [IAM 提供的當前企業團隊連結](iam.model.md#model-2)。兩種管理清單與寫入共用可揭露的目標。企業團隊以來源 ID、團隊世代與連結世代識別，提交時重驗操作者、組織版本與目標。解除連結後舊授權不再生效，重新連結須重新授權。直接角色、其他團隊與基礎權限各自判定。組織只能撤銷該庫自己的追加授權。管理查詢只傳回 teamRoles 中的團隊 ID 與有效角色。介面以相同的一次比對決定按鈕文字與授權或撤銷動作。

[治理轉移](../../src/contexts/collaboration/domain/repository-governance.policy.ts)保留庫 ID。建立時明寫 ownerGeneration、governanceVersion 與 accessVersion 為 0。讀取完整授權文件時，三者都必須為非負安全整數。缺欄位不代表初始版本。移轉同時更新歸屬世代、治理版本、存取版本與可見性版本，清除舊團隊、直接角色及摘要讀者，並退回私人。重送須重驗兩端與收據世代。封存後仍可隱藏，不能重新公開。可見性零版沒有前版，立即重送須有同值的後繼版本。

| 模組與一致性邊界                                                                                                                                                                                                                                                                 | 不變量及可觀察轉移                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Issue](#domain-issue-cases)、[討論](../../src/contexts/collaboration/domain/repository-discussion.aggregate.ts)                                                                                                                                                                 | Issue 起始 version 1，依預期版本指派、關閉或重開。留言採請求識別。Discussion 的分類決定能否採納答案；由討論建立 Issue 要保留來源與原留言。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| [Label](../../src/contexts/collaboration/domain/repository-label.entity.ts)、[Milestone](../../src/contexts/collaboration/domain/repository-milestone.entity.ts)、[工作關係](../../src/contexts/collaboration/domain/repository-issue-relation-graph-issue-relations.service.ts) | 標籤、里程碑指派限同庫；一個 Issue 同時最多有一個里程碑。Issue 父子與阻擋關係可跨庫，異動須檢查兩端及同種關係圖的循環。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| [Wiki](../../src/contexts/collaboration/domain/repository-wiki.aggregate.ts)                                                                                                                                                                                                     | Wiki 的穩定頁面身分與可變 slug、內容版次分開。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| [活動](../../src/contexts/operations/domain/workforce-attendance-participation.aggregate.ts)、[圍籬](../../src/contexts/operations/domain/workforce-attendance-check-geofence.specification.ts)                                                                                  | [活動資格](../../src/contexts/operations/domain/workforce-attendance-check-in-access.policy.ts)核對個人庫本人或組織成員資格、庫讀權與當前 Owner。同一 User 跨庫、跨 Owner 最多一筆有效可配對簽到；全域指標在同一交易重驗來源資格及世代。簽到／簽退、指標、收據與事件同時提交，晚到指令不得結束較新的場次。來源授權成立後，同一意圖可在封存後重讀既有成功收據。新收據比對完整意圖指紋及歸屬世代，不決定容器生命週期；封存阻止新異動，未配對簽到不阻止封存或移轉；來源封存、撤權或移轉後，其他合資格庫的新簽到可替換指標而不改寫歷史；未被替換的同世代指標可於資格恢復後配對。[簽到簽退收據](../../src/contexts/operations/domain/workforce-attendance-check-in-receipt.vo.ts) |
| 星標、[貢獻](../../src/contexts/collaboration/domain/repository-insights-period.vo.ts)、[Pulse](#domain-insights-pulse)、[Actions](#domain-actions-cases)                                                                                                                        | 星標是 User–Repository 關係。貢獻、參與者、期間活動及 Run 用量由各自有權的來源推導；訂閱和收件匣在 Notification 收件匣。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

<a id="model-4"></a>

#### 文件位置與 Issue 來源

從[文件位置建立 Issue](../../src/contexts/collaboration/domain/repository-version-control-issue-source.service.ts)須以目的庫的分支與當前 HEAD 定位保留的提交。Fork 可沿用來源歷史，其他庫的同名分支不能代替本庫分支。有效文字位置可以沒有標籤。工作狀態、內容、留言與協作事件各自檢查所需的版次，重送不憑另一個計數器推斷結果。

#### 來源事件與集合所有權

[來源事件](../../src/contexts/collaboration/contracts/repository-public.api.ts)以穩定 ID 辨識同次提交。狀態與待送資料、消費效果與確認各自原子提交，失敗後重試，詳見[事件契約](#scope-21)及[事件交易](../../src/bootstrap/events/bootstrap-repository-event-bus.server.ts)。使用者可選的 Workflow 依[目錄篩選](../../src/contexts/collaboration/domain/repository-actions-workflows.aggregate.ts)，空目錄時不得將內部成就處理當成可執行的工作流程。

[集合所有權登記](../../src/contexts/collections.json)（commentReactions 僅為 Issue／Discussion 留言下的子集合；issueTimeline 僅為 Issue 下的新歷史事實子集合） · [操作與驗收](repository.invariants.md#ports)

#### 建立一致性邊界

[RepositoryCreation](../../src/contexts/collaboration/domain/repository-definition.factory.ts) 同時包含容器與 [VersionState](../../src/contexts/collaboration/domain/repository-version-state.aggregate.ts)。Domain Factory 是建立條件的權威：新庫、Fork、Template 均須具有唯一合法預設 Branch；新根庫 HEAD 為 null，衍生庫具完整可達歷史，Fork 保留來源譜系。容器識別值（repositoryReference）不能作為建立計畫。[建立用例](../../src/contexts/collaboration/application/repository-create-repository.command.ts)取得可信操作者、Owner 及版本，透過 [建立 Port](../../src/contexts/collaboration/ports/outbound/repository-create-repository.out-port.ts)提交完整計畫；普通建立及版本衍生共用 [原子 Adapter](../../src/contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-main.server.ts)，拒絕缺漏計畫並一併寫入容器、名稱及版本狀態，收據在呼叫交易同時成立。沒有新增資料集合或通用交易框架。庫內其他業務資源仍保持獨立聚合。

<a id="model-7"></a>

### 模組裁定

| 現行模組                                    | 模型角色與設計決定                                                                                                                                                                                   | 決定交易邊界的反例                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| repository、庫授權                          | Repository 根治理歸屬、名稱、封存與直接授權。地址為值；有效角色由 IAM 評估。                                                                                                                         | 移轉後用舊 Owner 或舊授權寫入必須失敗。容器版本無法取代每筆 Issue 的版本。                                                                                                                                                                                                                                             |
| issue                                       | Issue 根保留留言、指派、關閉理由與來源版本。提及解析為純規則。                                                                                                                                       | 關閉父項只改變該 Issue 的狀態。                                                                                                                                                                                                                                                                                        |
| issue-relation-graph                        | 父子與阻擋關係都依同種關係的全圖檢查循環；父子關係另受唯一父項、深度與廣度限制。                                                                                                                     | 改掛父項時，原邊、新邊及按關係種類共用的圖版本一起提交。即使兩端分屬不同庫，也要阻止第二個父項和循環。[規則](../../src/contexts/collaboration/domain/repository-issue-relation-graph-issue-relations.service.ts) · [交易](../../src/bootstrap/operations/repository/issue/repository-manage-issue-relations.server.ts) |
| discussion                                  | Discussion 根管理留言、回覆與答案引用。Category 決定可用格式，採納及關閉分別轉移。                                                                                                                   | 回覆既有回覆或選取另一討論的留言不能建立合法關係。轉成 Issue 保留來源身分。                                                                                                                                                                                                                                            |
| label、milestone                            | 保留兩種可獨立維護的分類資源。Label 的正規化名稱、顏色和 Milestone 的期限是值。指派是資源間關係。                                                                                                    | 同一 Issue 可有兩個 Label；第二個 Milestone 必須取代原指派。不可用同一個多選模型表示兩者。                                                                                                                                                                                                                             |
| wiki、Resource.Information File（外部來源） | Repository 的 Wiki Page 維護頁面與修訂；Resource.Information 的 File 根維護可被引用的固定 Revision。Repository 持有 Issue 證據關係，頁面按穩定 ID 改名。                                             | File 新增一版仍可核對舊版，Wiki 改 slug 仍是原頁。兩者各自處理版本競爭。                                                                                                                                                                                                                                               |
| activity                                    | CheckInSession 記錄簽到與可選配對的簽退。位置及精度是值；資格、圍籬及可配對世代是政策。ActiveCheckIn 以全域 User 為唯一一致性鍵，和接受的 CheckInSession、收據及事件原子提交，不推導工時或出勤義務。 | 晚到的群組簽退不可配對之後才成立的簽到；封存、移轉與撤權可使指標失效，但不得推定物理離開或偽造歷史；來源有效性與配對決策由 [Workforce](../../src/contexts/operations/domain/workforce-attendance-participation.aggregate.ts) 裁定。                                                                                    |
| pulse、contribution                         | 同域讀取分組。Pulse 計來源事件，Contribution 依個人及期間取來源活動，兩者沒有獨立寫入根。                                                                                                            | 同一 Issue 關閉兩次時，Pulse 的關閉次數與相異 Issue 數應可不同。[時窗](../../src/contexts/collaboration/domain/repository-insights-pulse.service.ts) · [彙總](../../src/contexts/collaboration/application/repository-read-pulse.query.ts)                                                                             |
| actions、星標                               | Actions 維護庫內流程語意與具名 Run 查詢；星標為 User–Repository 關係，私人清單屬該使用者。兩者分別保留。                                                                                             | 內部成就 Run 不因有資料即可手動觸發。重送星標不增加第二筆關係。[Actions](#domain-actions-cases)                                                                                                                                                                                                                        |

#### Activity 收據與事件訂閱

[討論授權與建立收據](../../src/contexts/collaboration/domain/repository-discussion.aggregate.ts)供操作准入及寫入快照共用。新增討論先查讀權，公告分類另查維護權。改選有效答案才前進協作版次。[Issue 建立與留言](../../src/contexts/collaboration/domain/repository-issue-publication.policy.ts)決定相符重送、首次事件及不可再現的舊提及者處理，資料庫只保存來源決定的事實。

[Wiki 版本收據](../../src/contexts/collaboration/domain/repository-wiki.aggregate.ts)比對作者及內容，首次建立另比對初始路徑。更名比對原路徑與目標路徑。[熱門排序](../../src/contexts/collaboration/domain/repository-star.service.ts)只消費允許揭露的計數，隱藏值保持空值，依星數、名稱及識別穩定取前六筆。

[Activity 收據](../../src/contexts/operations/domain/workforce-attendance-check-in-receipt.vo.ts)以動作、指定場次、群組請求時間和定位觀測值辨識重送，另核對歸屬世代。未帶指紋的歷史收據沿用原動作與指定場次比對。持久層負責既有編碼與交易。MINI App 的[正式入口](../../src/contexts/operations/adapters/inbound/functions/workforce/activity/repository-activity.functions.ts)與 [LINE 群組](../../src/bootstrap/operations/line-messaging/line-messaging-line-group-interaction.server.ts)共用[活動寫入](../../src/contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-attendance.server.ts)。簽退收據不代表 Workflow Run、跨庫後續工作或發點成功。

[公開事件](../../src/contexts/collaboration/contracts/repository-public.api.ts)包括 issue.assigned、issue.closed、activity.checked-in 及 activity.checked-out。公開事件契約和實際訂閱名單分開維護：個人成就、庫內 Actions 與群組通知各自消費關閉事實，彼此不必等待對方的結果。其餘表列查詢和狀態寫入依各自的 Operation 驗收。[簽到簽退事件](../../src/contexts/operations/contracts/workforce-activity.schema.ts) · [訂閱名單](../../src/bootstrap/events/bootstrap-repository-event-bus.server.ts)

#### 公開 Issue 語言

[Issue 模組](../../src/contexts/collaboration/domain/repository-issue.aggregate.ts)定義合法關閉理由與狀態命令；公開契約沿用同一型別。關係圖有自己的[命令及寫入 Port](../../src/contexts/collaboration/ports/outbound/repository-manage-issue-relations.out-port.ts)，是與單筆 Issue 轉移不同的競爭邊界。

從有完整讀權的 Repository 快照取得 Owner、歸屬世代、封存狀態及 IAM 的有效資格。具名來源建立用例共用 Issue 初始化、編號配置與提交。Project 提交草稿轉正結果；Repository.Issue 提交跨庫後續工作收據。

#### 群組操作與配對

Repository 群組操作沿用當前歸屬世代、活動授權及通知政策；資源移轉後重新查核配對。 [群組綁定契約](../design/line/SPEC.md)

<a id="model-11"></a>

### 資料版本控制：最小 Domain Module

`repository.branch.push` 的 `content` 維持字串或刪除用的 null。格式不符時拒絕提交，不推進分支或保存成功收據。Data document 的 [format](../../src/contexts/collaboration/domain/repository-version-control-data-document.entity.ts) 可為 text、object、list 或 blocks。object 與 list只接受對應根型別的 JSON 物件或陣列，保留原始字串、空白與數字精度，不推測 Schema 或自動解讀為檔案引用。未標記的歷史版次為 text。新增省略格式時採 text，編輯省略時沿用舊格式，明示格式可轉換。刪除使用 null 且省略格式。格式與原文均相同才是無變更。三方合併以整份文件判定，格式不同即使原文相同也不視為相同結果。Actions 依保存原文計量。檔案頁的版次連結只定位已授權的固定 Revision，不授予下載權或複製至 Fork。

#### 區塊文件與引用

[區塊文件](../../src/contexts/collaboration/domain/repository-version-control-blocks.vo.ts)由使用者明選 `blocks`。每個位置含文件內唯一的 `id` 與 `value`，順序由陣列決定。原文採用 `JSON.stringify` 緊湊格式。相同定位可重複出現，重新排序保留 ID。區塊連結定位於分支、文件及位置，分支更新後顯示目前內容。並行提交仍核對開啟時的 HEAD，整份文件一起提交，衝突時保留草稿供複製。

區塊文件未貼文件標籤時保留陣列格式，貼標後為 `{labelIds,rows}`。文字列可另含 `labelIds`。各層以不重複的 UUID 引用標籤，僅以當前庫有效標籤解析，不複製標籤名稱或改寫歷史。依標籤建立草稿時，逐一以選定標籤複製明選文字，各自取得新位置，不帶來源指派、連結或 Issue。副本的 `copyOrigin` 保存 `templateKey`（原文件 ID 與原位置 ID 用冒號連接）和本次選取的 `labelId`。再次複製保留原鍵。只有仍被文件或列引用的指定標籤可參與首次 Issue 建立的對齊。此鍵是使用者宣告的分組，不作權限或證據，亦不要求模板仍存在。使用者確認後才以一次版本提交保存新文件。從區塊開立議題會在 Issue 固定 `sourceBlock` 的分支、提交、文件與位置，獨立於文件內手動編輯的反向引用。

文字可直接寫入。物件引用沿用 Core `ResourceRef` 的 `kind` 與 `id`，以 `repositoryId` 區分來源，必要時帶 `revisionId`。文件 ID 定位文件，`文件 ID:位置 ID` 定位區塊。檔案固定版次。新類型可直接保存，未提供路由時只顯示識別資料。文件、區塊與重複目標的反向引用只從當前可讀分支的 HEAD 推導，不遞迴展開。開啟跨庫引用使用明確的 `ownerId` 作為路由提示，缺少時停用跳轉，衍生庫不會自動改指同號目標。目的頁面重驗資格。引用不授予權限，不建立證據關係。

超過 1024 個 UTF-16 碼元的原文按 JSON 字串編碼成 UTF-8，依內容雜湊在庫內去重，與 HEAD 同交易分段保存（每段 512 KiB）。舊行內資料仍可讀。每庫歷史的中繼資料含短文預算為 350,000 bytes，長文去重後為 4 MiB，展開長文為 16 MiB。超額拒絕整次變更，不截斷。及涵蓋重送、重排、移除及重新開啟。

#### 版本操作與交付範圍

本切片交付正式操作、交易持久化與 Repository Content 與版本專用頁面。版本範圍為獨立的 Data documents；File／Wiki 保持既有來源、固定版次及授權，不作為獨立 Snapshot 項目。Issue、Discussion、IAM、活動、檔案證據與其他即時狀態不隨 Branch 或 Fork 回滾、複製或合併。

| 模組                                                                                            | 事實與不變量                                                                                                                                                                                                                                                                                       |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [commits](../../src/contexts/collaboration/domain/repository-version-control-commit.entity.ts)  | Commit 固定作者、時間、來源庫、根庫、有序父提交（零、一或二）與內容版次引用。Snapshot 的 kind + resourceId 是譜系內穩定的邏輯鍵；sourceRepositoryId + revisionId 定位來源不可變內容。禁止重複鍵與跨譜系父提交。Data entry 另保留不可變文字；Compare 推導新增、修改與移除，不產生第二份可編輯狀態。 |
| [branches](../../src/contexts/collaboration/domain/repository-version-control-branch.entity.ts) | Branch 是庫內唯一命名的分支；初始 main 的 HEAD 為 null，首次提交後指向不可變 Commit，不持有另一份資料；名稱先採簡單 ASCII 路徑段。                                                                                                                                                                 |
| [fork](../../src/contexts/collaboration/domain/repository-version-control-fork.service.ts)      | Fork 保留新庫、直接父庫、根庫及來源 Commit，初始 Branch 沿用來源指標。當前來源 Owner 且可寫者才能衍生至自己的私人庫；建立 Repository、名稱保留、譜系及來源分支歷史在同一交易完成。                                                                                                                 |
| [pull](../../src/contexts/collaboration/domain/repository-review-pull-request.aggregate.ts)     | Pull Request 屬於目標庫，固定兩端名稱與 HEAD；同譜系才可提出。[提案狀態](#model-14)與草稿屬性分開判定。Review 與文件留言保留所見 HEAD。Merge 與目標 HEAD 變更是同一候選轉移；來源指標不變。                                                                                                        |
| [push](../../src/contexts/collaboration/domain/repository-version-control-push.service.ts)      | 比對 Expected HEAD 並驗證完整 DAG 祖先鏈；缺失、循環、倒退與分歧拒絕。只支援 fast-forward，無 force push。                                                                                                                                                                                         |

<a id="model-14"></a>

##### 提案狀態

圖中箭頭表示[用例](../../src/contexts/collaboration/application/repository-manage-version-control.command.ts)成功後的轉移。草稿是提案屬性，禁止合併。重開保留原編號與既有審查、留言。

初始 → open : 建立並固定兩端 HEAD；open → closed : 關閉；closed → open : 重開並重新固定兩端 HEAD；open → open : Refresh proposal 重新固定兩端 HEAD；open → merged : 非草稿且合併檢查通過。

#### 提交譜系與交易

[案場 REST 回應](https://docs.github.com/en/rest/repos/repos)中的 pushed_at 表示案場版本資料的發布時間。空案場取建立交易實際寫入的初始分支時間，已有快照時取最後提交時間。last_snapshot_at 在第一份快照前為 null。缺少初始化紀錄時不可用查詢時間補值。摘要授權透過既有 RPC 提供，REST 清單在分頁前排除無法讀取版本關係的摘要，避免將未知衍生關係標示為 false。

[建立衍生案場](https://docs.github.com/en/rest/repos/forks#create-a-fork)可指定公司公開名稱。來源案場仍要求管理與寫入權，目的公司另要求現任管理權，在建立交易內核對公司版本。只複製選定分支的可達 Firestore 版本，不複製即時資源或來源授權。相同請求重送必須仍有兩端權限，目標不得已移轉。回應使用目的案場當前可讀資料，清單在分頁前查驗目的名稱。

[版本查詢](https://docs.github.com/en/rest/commits/commits)以保留的 Firestore 快照識別碼表示 sha 與 tree.sha。使用原始父版本順序，僅公開可驗證的用戶名稱。比較的 ahead_by 與 behind_by 按兩側可達版本的差集計算，不受分頁影響。尚無快照的分支不出現在版本分支清單，單筆查詢也回傳 404。取消有效訂閱會回傳原始建立時間，沒有有效訂閱時回傳 404。

[版本留言](https://docs.github.com/en/rest/commits/comments)以保留的版本識別碼篩選後分頁。文件路徑須存在於該版本的 Data 快照，行號從 1 開始。整份文件或整個版本也能留言。重送沿用原始位置，變更位置視為不同請求。

[讀取案場內容](https://docs.github.com/en/rest/repos/contents#get-repository-content)以保留的快照識別碼固定連結。Data 文件的 content 為 UTF-8 位元組的 Base64，size 為編碼前的位元組數。外部檔案及 Wiki 在快照內只保存版本參照，回傳該參照的 JSON，保留原本的 entry，沒有額外的來源讀取權。同名時選取 Data，若只有多個無法區別的外部參照則拒絕。

[部署](https://docs.github.com/en/rest/deployments/deployments)記錄案場版本、環境分類與字串 payload。指定 required_contexts 時，交易逐項核對同一版本的最新狀態，缺少或未通過即回傳 409。停用的 Webhook 未傳送事件，last_response 的三個欄位皆為 null。

[下載案場快照](https://docs.github.com/en/rest/repos/contents#download-a-repository-archive-zip)先回傳 302，指向同一案場、固定版本的下載網址。ZIP 與 TAR.GZ 下載時重新查核權限，只封裝 Data 文件。TAR.GZ 使用 USTAR，無法完整保留的路徑會回傳衝突。

[發布](https://docs.github.com/en/rest/releases/releases)以原交易的快照訊息和資源筆數產生選用說明。清單優先顯示最新可列為正式版本的紀錄，排除預覽版及明確停用的紀錄。legacy 沿用建立時間。討論分類須在同一案場存在，只提供分類連結，不另發文。附件清單固定為空。

[資料合併提案](https://docs.github.com/en/rest/pulls/pulls)會驗證兩端案場與目前用戶名稱，使用原始基準與提案快照計算差異。commits 計算提案端獨有的可達版本，增刪行數只計 Data 文字。issue 以可讀事項的編號和標題建立獨立提案，保留原事項。更新時 base 是原分支名稱的前置條件，關閉與重開各自獨立，重開還須核對兩端版本。

[事件](https://docs.github.com/en/rest/using-the-rest-api/github-event-types)只顯示可解析用戶名稱的紀錄。PushEvent 的 ref 與 head 指向同一份快照。通知的 latest_comment_url 指向事項的最新留言錨點。尚未設定公開名稱的用戶在自己的 REST 資料中會看到空字串 login、login_assigned 為 false 及個人路徑。

[公司資料](https://docs.github.com/en/rest/orgs/orgs#update-an-organization)沿用現任管理權與 If-Match 版本。可一次調整聯絡資料，變更名稱或預設權限須分別提出。內容寫入指定的 author 與 committer 必須符合登入用戶的顯示名稱及公開信箱，快照仍以登入用戶為作者。

[標記通知已讀](https://docs.github.com/en/rest/activity/notifications#mark-repository-notifications-as-read)以收件者、案場及截止時間為界，同一交易核對可讀來源與更新未讀通知。單次超過 500 筆候選時拒絕整批操作。

[盤點流程](https://docs.github.com/en/rest/actions/workflows)隨案場建立，啟停與觸發設定記錄更新時間。流程與執行紀錄使用本地識別碼及案場網址。查詢執行紀錄重新核對案場與快照，保留沒有 Git 電子郵件的空署名。取消與重跑成功分別回傳 202、201 及空物件，詳細收據由交易保存。

[刪除執行紀錄](https://docs.github.com/en/rest/actions/workflow-runs#delete-a-workflow-run)要求目前寫入權、有效歸屬世代及已完成的案場流程。移除執行內容及佇列項，保留執行識別佔位和命令收據以防重複觸發。內部事件收據不開放此操作。

同一譜系的初始 Commit 由根庫建立。新增 Branch 與 Fork 均引用已有 Commit；不同 Fork 可新增各自的 Commit，但沿用根庫識別。舊單父 Commit 不遷移。

[發布清單](https://docs.github.com/en/rest/releases/releases#list-releases)是已發布文件下載的唯一清單。`downloads_url` 指向同一個 `/releases` 集合，沿用授權、分頁與固定版次的 ZIP、TAR 連結。停用 `has_downloads` 後，清單與歷史仍可讀，封存檔重導與實際下載均回應 403。已取得的連結不可繞過目前政策。此設定不取代個別文件的讀取權限。

`pull_request_creation_policy` 預設為 `all`，仍需通過來源與目標的存取檢查。`collaborators_only` 要求目標有內部可見性以外的授權來源。建立提案時在交易內檢查，已成功的請求重送仍須具備讀取權限。三方合併建立新版次時，`merge_commit_title` 預設沿用提案標題，也可選擇合併編號。`merge_commit_message` 預設留空，可選擇提案標題或內文。快轉保留原版次訊息。

個人與組織可在建立時設定 `is_template`，初始中繼資料版本為 0。建立收據綁定範本與匯出選項，同鍵不同設定回應 409。後續變更範本必須核對中繼資料版本，下載政策則核對治理版本。

[Fork 清單 REST 入口](https://docs.github.com/en/rest/repos/forks#list-forks)沿用 GitHub 的集合、排序與分頁介面。清單僅顯示查閱者有權讀取的 Firestore 衍生庫，並以衍生庫識別碼提供 `id`、以父庫關係提供 `fork: true`、以譜系記錄的建立時間提供 `created_at`，以版本狀態的更新時間提供 `updated_at`。清單分頁前排除無法解析或名稱不符的公開地址。Internal 即使帶有舊的公開旗標，仍回傳 `private: true`。建立回應依成功收據提供新案場的 `id`、`node_id` 與 `repositoryId`，並回傳建立時的名稱、私人可見性及所選分支。

[案場詳情](https://docs.github.com/en/rest/repos/repos#get-a-repository)的 `forks_count` 和 `forks` 計算可讀的直接衍生案場。`network_count` 計算[同一譜系](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/working-with-forks/about-forks)中可讀的所有衍生案場，包含多層衍生與目前查閱的衍生案場，排除根案場。摘要省略這些統計。`language` 沿用預設分支 Data 文件的 UTF-8 位元組統計，取總量最多的格式，同量時依名稱排序，空白案場為 null。案場未提供軟體授權或停用機制，`license` 為 null，`disabled` 為 false，封存狀態另由 `archived` 提供。

Pull Request 可提出分歧版本。下圖比較同一組分歧 HEAD 的兩種操作，擇一執行。箭頭從父提交指向新提交，第一父提交屬於要更新的分支。

- 唯一合併基準 → 目標 HEAD；唯一合併基準 → 來源 HEAD；目標 HEAD （第一父）→ Merge：推進目標，PR 已合併。
- 來源 HEAD （第二父）→ Merge：推進目標，PR 已合併；來源 HEAD （第一父）→ Update source branch：推進來源，重新固定 PR；目標 HEAD （第二父）→ Update source branch：推進來源，重新固定 PR。

[資料級三方合併](../../src/contexts/collaboration/domain/repository-version-control-merge.service.ts)是 Pull 合併及更新來源分支的同一快轉／合併轉移；唯一最佳共同祖先且資源沒有衝突才建立雙父 Commit。快轉沿用既有提交。[歷史決策](../../src/contexts/collaboration/domain/repository-version-control-history.service.ts)統一核對已提交分支 HEAD、可達資料歷史與來源 Commit 識別；輸入歷史不完整回傳 invalid，識別衝突回傳 conflict。同步 Fork 仍只接受快轉。

[更新來源分支](../../src/contexts/collaboration/application/repository-manage-version-control.command.ts)在同一交易併入目標變更並重新固定 PR。跨庫須兩端 Owner 及寫權，受保護的來源分支拒絕直接更新。

Application 取得可信 Actor、在 Firestore 交易中確認當前 Owner／讀寫權／封存與歸屬世代、建立唯一 ID／庫內編號、重驗 Expected HEAD 與 PR 狀態。跨庫 PR 必須由可寫的來源 Owner 提出並具目標讀權；Merge 須有目標寫權、來源讀權及提案人仍為來源 Owner。兩端移轉使提案失效，讀取亦重新檢查兩端，無權不得披露差異。Fork／跨庫 Merge 將獲授權的完整祖先歷史及文字內容複製至目的庫，由其當前讀權控制，來源撤權後不會破壞已接受的副本。譜系一致不授權。

#### 容量限制與驗收

MVP 每庫以一份有界狀態文件維護預設分支、分支指標、不可變提交和 PR；另以獨立請求收據維持冪等。原子交易不留下孤立提交、重複 Fork 或半次合併。最多 12 分支、64 提交、32 PR、每 Snapshot 12 文件，以及上述中繼資料與長文預算；超限回傳 limit，不裁剪歷史。新建根庫在同一建立交易寫入名稱、容器與版本狀態：defaultBranch 為 main、唯一 Branch 的 headCommitId 為 null、commits 為空。首次 Push 以 null Expected HEAD、main、非刪除資料建立 Root Commit，更新原分支 HEAD 並保存收據；同筆交易重驗當前資格與初始分支狀態，其餘 Push 仍須匹配非空 HEAD。首次、後續與顯式空 Root 使用 [commitToBranch](../../src/contexts/collaboration/domain/repository-version-state.aggregate.ts) 同一個領域轉移：取得可選 Parent、產生 Snapshot、建立不可變 Commit、移動原 HEAD。顯式初始化 API 不再有獨立歷史工廠。需要既有 Commit 的分支管理、衍生、標籤、PR、模板與 Workflow 不接受 null HEAD。空庫刪除允許移除未提交的初始分支，仍須查驗所有來源依賴；已保存歷史、Fork 或範本衍生庫不得沿空庫入口清除。不回填或推測舊分支的建立時間及作者。Fork 清單至多檢查 32 個候選並逐一授權。尚不提供行級自動衝突解決、遠端 Git 協定、File／Wiki 遷移、組織目的 Fork 或解除歷史限制。

涵蓋不可變提交、比較、分支隔離、Expected HEAD、Push 拒絕分歧、Fork 譜系及同庫／跨庫 Pull Request；涵蓋實際持久化、競爭、重送、跨庫授權及封存。

### Insights 來源事實

版本洞察由 Commit、Branch、Fork、Pull Request 推導；規範檢核只讀預設分支 Data documents。Issue 阻擋邊是 Dependency 的直接依賴來源，不混入父子關係。Discussion 新建保存獨立 createdAt，留言使用既有作者及建立時間；未知舊資料不回填。Community 與 Traffic 取含今日的 14 個 UTC 日，內部 Actions 收據與投遞採觀測時刻往回七天，包含起點和觀測時刻。Repository 決定讀取範圍，儲存介面只使用傳入的日期鍵或區間。未取得有限且順序正確的計時資料時保留收據件數，不列入時間平均。Traffic 是已授權且可見頁面的日內去重觀測，沒有完整訪客追蹤。Actions DeliveryAttempt 是實際訂閱嘗試，成功與 Run 收據共同提交，已回報錯誤的觀測保留獨立事實，待投遞不等於失敗。各讀取具名契約、統計區間、候選上限、TTL 與可見性見[Insights 規格](../design/repository/insights/ui-spec.md)。

#### Repository 治理擴充

- Branch 更名、刪除、預設分支變更及保護均使用 Expected HEAD；退休名稱保留，避免舊 PR 重新指向不同資源。保護分支禁止直接 Push，合併需非作者現行有效核准且無有效變更要求。只實施此單一保護政策，不建置通用 Ruleset 引擎。
- Tag 是庫內固定 Commit 引用，最多 64 筆；刪除 Tag 不刪除歷史。退休 Branch 名稱最多 64 筆。所有版本治理沿原狀態文件與收據交易。
- Fork 同步只允許有權保留來源資料的 Owner 對未受保護的目的分支快轉，重查兩端 HEAD。
- Topics、Repository-local string properties、Template 開關歸 Repository 根；各次更新使用 metadata version。Template 複製顯式選定的預設分支資料至新私人庫，建立獨立初始歷史，不複製來源授權、Issue、Wiki、File 或 PR。
- PR Review 固定 base/head，當前有效核准由兩端讀寫資格判定；已撤權或過期核准不得滿足保護政策。留言可依資料文件定位，非程式碼行級註解。
- 新 REST 資源查詢由同一授權 VersionView 投影，寫入共用原命令、IAM、收據及交易。公開 Actions 實際運作範圍另見 [Actions](#domain-actions-cases)。

#### Issue 內容版次

Issue Content Revision 獨立於 Issue Lifecycle version。來源編輯以期望內容版次及當前作者／Write 資格判定；舊內容保存於 Issue 的 contentRevisions 子集合。IssueEdited 僅含事件定位、變更欄位標誌、內容版次及有效新提及，不攜帶歷史本文。原始建立意圖摘要保證後續編輯不破壞建立重送。

<a id="model-20"></a>

### 跨庫後續工作

Follow-up Run 是一次成功的業務執行。其識別以原 Owner、來源 Repository 與意圖 ID 決定，並記錄來源 Issue、目的 Repository、標題、發起者及目的 Issue ID。發起時來源 Issue 須已關閉，目的庫須未封存。兩筆不同意圖仍可各自建立後續工作。

[跨庫操作](repository.invariants.md#ports-6)先核對同一 Owner 下兩個不同庫的完整讀權。圖中核對均須通過才能沿箭頭繼續。核對失敗時，不得建立目的 Issue 或回傳成功收據。

- 按原 Owner、來源庫、意圖 ID 查 Run → 已有收據？；已有收據？ （無，首次執行或未提交的重試）→ 重驗管理資格、來源 Issue 已關閉及目的庫可建立；重驗管理資格、來源 Issue 已關閉及目的庫可建立 → 同一交易建立目的 Issue 並保存 Run。
- 同一交易建立目的 Issue 並保存 Run （提交失敗）→ 兩端皆不生效；同一交易建立目的 Issue 並保存 Run （提交成功）→ 回傳新 Run；已有收據？ （無，僅讀取）→ 不建立 Issue 或收據。
- 已有收據？ （有）→ 核對兩端歸屬世代、原操作者、來源 Issue 與目的庫；核對兩端歸屬世代、原操作者、來源 Issue 與目的庫 （獨立讀取）→ 回傳既有目的 Issue ID，不寫入；核對兩端歸屬世代、原操作者、來源 Issue 與目的庫 （重送執行）→ 另核對原標題 → 回傳既有目的 Issue ID，不寫入。

來源 Issue 重開、目的庫封存或失去帳戶管理資格均不影響仍有權查閱的歷史收據。

[收據](../../src/contexts/collaboration/domain/repository-issue-follow-up.service.ts)沿用 `automationFollowUpRuns` 與原有 Owner、來源庫、意圖 ID 的有序雜湊鍵。兩端歸屬世代保存在收據內，任一端移轉後再移回亦不得重用。交易只在首次成功時建立收據，沒有獨立的流程狀態、排程或 Attempt。

<a id="model-21"></a>

### 工項與 Issue 追溯

相同 Issue 建立意圖重送，驗證現行讀權與原始意圖後回傳建立時的內容與初始狀態。後續內容與工作狀態由查詢取得。

[工項資料流](../design/collaboration/work-planning.md#一次交付的資料流)由 Resource.Information 預覽固定檔案版次。確認後 Repository 分支提交保存來源及工項。每列為可編輯文字區塊，以文件與位置 ID 定位，改名、重排不變。文字區塊可附加非空的 `issues` 陣列，每個目標沿用 Core ResourceRef，加上來源 repositoryId，kind 固定為 issue，id 為正規化的議題編號字串。同列同庫同號不得重複，解除最後一筆後省略欄位。分割時原位置保留引用，刪除位置不刪除議題。

編輯器提供同庫連結。引用只記錄地址，允許尚未建立的目標，不複製標題或工作狀態。Fork 保留原庫 ID。Issue 詳情依使用者操作從可讀分支 HEAD 推導反向引用，連回分支、文件和區塊。舊提交、無權讀取的來源及其他庫的同號目標不計入。

原合約登錄、辨識、修訂、追溯及其 RPC、HTTP 和頁面停止提供。Repository 保管舊 contracts 與 contractRevisions 的保存責任，保留 issueTraces 和原收據，不提供新寫入。有封存資料的庫仍禁止刪除。舊文件的 contractId 保留為不可點擊的識別資料，歷史提交不改寫。

#### 封存資料交接

移轉只建立新文件，不更新舊基準。以同一份授權快照取得 contracts/{id} 指定的 contractRevisions/{revisionId} 和該合約的 issueTraces。來源庫、合約 ID 和版本必須相符，逐筆查核固定檔案版本與同庫 Issue ID 對應的現行編號。未能解析、來源權限不足或有重複識別時停止整份移轉。金額、當事人、條款與收據只留在封存資料。檔案本身可能含敏感資料，發布前另核對目標讀者範圍。

示範將固定證據及標的轉成 blocks。以 items- 加合約 ID 作為文件 ID，位置採來源類型和原始 ID 的 SHA-256，保留追加標的 ID 中的斜線語意。不按名稱或排列配對。先核對文件不存在，再經 repository.branch.push 使用當前 HEAD、同一請求 ID 和同一內容提交。遇到衝突先重讀，禁止覆蓋已編輯文件。核對檔案版次、項數與每條連結並回讀舊記錄。移轉未確認前保留原始封存，不自動刪除、不複製金額至文件。

<a id="model-23"></a>

### 收件者的通知串

[Notification](notification.model.md#model) 的 Thread 是以接收者、Repository、來源種類與資源 ID 定位的聚合根。舊 Issue Thread ID 不變；PR 與 Discussion 使用獨立種類命名空間。指派版本、事件時間與 read、done、saved、subscribed 共同描述狀態。較新且在訂閱期內的指派會將通知串設為未處理與未讀，保留儲存狀態；舊版、相同版或早於恢復訂閱的事件沿用原狀。批次變更依當下來源和接收者逐筆驗證後一起提交。[領域轉移](../../src/contexts/communication/domain/notification-inbox-thread.aggregate.ts) · [設定值](../../src/contexts/communication/domain/notification-inbox-notice-state.vo.ts) · [收件匣交易](../../src/bootstrap/dependencies/repository/firestore/repository-inbox.server.ts)

Repository Subscription 的鍵是 UID 與 Repository ID；首次關注或改變政策記錄 since，重送相同政策保留起點。政策由 [Watch](../../src/contexts/communication/domain/notification-subscription-repository-watch.aggregate.ts) 判定，舊資料維持關閉範圍。取消 Watch 不會取消來源指派或改動另一人的 Thread。清理跨域時由 Repository Adapter 在傳入的同一交易刪除自己的資料。[Watch](../../src/bootstrap/dependencies/repository/firestore/repository-subscription.server.ts) · [清理](../../src/contexts/communication/adapters/outbound/persistence/notification/firestore/notification-inbox-cleanup.server.ts)

「忽略儲存庫通知」保留個人偏好，不列入關注人數或關注清單。收件匣在消費事件的交易內重新檢查此偏好，略過指派、提及與協作通知。既有討論串和業務指派不變。恢復參與模式會移除忽略設定；選擇重新關注則開始新的通知窗口。

### 群組交付

[群組通知](#scope-34)只消費已成立的 IssueClosed。Repository 依[來源庫條件](../../src/contexts/collaboration/domain/repository-delivery-group-delivery.policy.ts)、綁定版本、在席與能力生效時間挑選群組；排入工作後，執行時重驗。綁定由 Account 提供，LINE 回應由技術 Adapter 處理。收件匣旗標與供應商接受訊息是不同狀態。[派送政策](../../src/contexts/communication/application/notification-line-group-issue-closed.handler.ts)

### 收件匣服務與旗標轉移

inbox 的 ThreadState 包含訂閱窗口及旗標值；applyThreadOccurrence 依各來源版本更新同一聚合根。delivery 的 isRepositoryEligibleForGroupDelivery（契約名 eligibleForGroupDelivery）只判斷來源庫條件，應以「庫可供群組派送」解讀；Notification 持有完整派送資格，並依 Channel 的綁定世代、能力及在席重驗。保留這兩層政策，避免其他呼叫者把單一布林當作可立即推播。Watch 沿用自己的配對與交易。來源事件由 Repository 發布，LINE 接受狀態由技術 Adapter 回報。

[Thread 模組](../../src/contexts/communication/domain/notification-inbox-thread.aggregate.ts)同時定義指派、內文提及、協作及人工旗標的轉移。從停收恢復訂閱，或將僅因 Watch 收到的通知串改為訂閱個別資源時，以操作時間設定接收起點。重送已生效的訂閱或變更已讀、已儲存、已處理狀態都不移動起點。舊資料缺少 subscribed 時保留既有解讀。

同一收件者與 Issue 的 Thread 共用旗標；version 保留原指派游標，mentionRevision 是內容提及的獨立游標。無指派的新提及串使用 version 0。reason 表示最近已知發生時間的來源原因，同時間以接受次序決定；不同序列的有效較早事件仍可將通知串設為未讀、未處理，不倒退排序時間。

#### 協作轉移

[協作轉移](../../src/contexts/communication/domain/notification-inbox-thread.aggregate.ts) 使用來源資源的 collaborationRevision，不比較指派 version 或 mentionRevision。同一協作序列只接受較新 occurrence；直接原因優先於參與、訂閱及 Watch。resourceSubscribed 明確區別僅由 Watch 觸發的 Thread 與資源訂閱；前者不因收到通知而擴大日後資格。跨頁消費以待投遞工作游標持久化，不另建 Queue。

### 工序候選與歷史建議

AI 原文工序候選是特定提交文字的暫時摘錄，沒有 Issue 身分。採用候選只編輯本地標題。關係圖沿用 Issue 的直接關係，以庫、庫內編號、種類與方向辨識邊，來源文件位置和證據版次獨立呈現。改變中心、來源或授權時依當前查詢重建。

歷史建議使用同源副本已完成的 Issue 標題作為可撤回的參考。文字相同、模板鍵相等或人工引用都不能單獨證明來源關係。原文、歷史和人工輸入各自保持語意。

<a id="model-28"></a>

### 定位與活動的目標歸屬

| 現有欄位或模型        | 語意                 | 目標責任             | 遷移要求                                                                                                                     |
| --------------------- | -------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `address`             | 地址                 | Repository.Location  | 保留舊座標字串                                                                                                               |
| `addressCenter`       | 中心座標             | Repository.Location  | 優先解析，不猜測                                                                                                             |
| `addressRadiusMeters` | 圍欄半徑             | Repository.Geofence  | 保留庫設定原鍵，單位公尺                                                                                                     |
| `checkGeofence()`     | 空間與精度判定       | Workforce.Attendance | 沿用 [Workforce](../../src/contexts/operations/domain/workforce-attendance-check-geofence.specification.ts) 判定，保留錯誤碼 |
| `checkInLocation`     | 簽到定位證據         | Workforce.Attendance | 保存當次快照                                                                                                                 |
| `checkOutLocation`    | 簽退定位證據         | Workforce.Attendance | 不覆寫簽到快照                                                                                                               |
| `ActiveCheckIn`       | 全域唯一有效簽到指標 | Workforce.Attendance | 以 User 為鍵，跨庫與 Owner                                                                                                   |

此處分配規則責任，儲存鍵不改名。`Repository.Action` 表達操作意圖，不保存成功狀態。詳見 [關聯與交易](#domain-activity-cases-2)。

### Content 領域模型

Repository.Content 持有公告。[Channel](channel.model.md#model) 持有群聊與已確認事項，[Notification](notification.model.md#model) 裁決摘要；檔案、固定版次及知識條目的完整來源權威見 [Resource.Information](resource.model.md#domain-information-model)。

#### announcement

Announcement 聚合根，以 Owner、Repository 與 ID 定位 → 操作；操作 （首次發布）→ 建立標題及純文字內文；操作 （修訂已發布的直接公告）→ 核對當前版次，保留識別；操作 （新增另一則公告）→ 使用新識別。

發布、修訂及撤回須在未封存的來源提交。撤回須匹配版次並保留終態識別以防復活。每次讀取重查來源資格，撤回即停止披露。

檔案所有權、來源資格及群聊公告驗證見 [Content 章程](#scope-41)。

公告固定於原 Repository 歸屬世代。同 Owner 重新取得資源時，上一世代的公告仍不可重開。

#### 限制來源的公告

群聊公告保留原始查閱主體，查詢重驗群聊證據、政策、綁定、目前庫授權與歸屬世代。撤回保留原公告識別並停止披露，確認重送沿用原記錄。其識別空間與 Repository 公告公開端點隔離。[程式入口](../../src/contexts/collaboration/application/repository-manage-restricted-announcement.command.ts)

直接操作使用既有公告與庫讀取權限。群聊採納公告維持原有讀者資格，且沿其來源入口撤回。

公告集合查詢 `feed` 接受至多 30 筆明確公告引用，在同一快照依來源完整讀權及歸屬世代讀取個人庫與組織庫。Content 保留首次引用順序並去重；撤回後停止披露。

#### 群組與政策作用域

來源規則與驗收見 [Channel](channel.model.md#model-2)。Repository 僅裁決來源資格及公告採納。

#### knowledge-entry

對話透過 [CurrentConversationRevision](../../src/contexts/communication/ports/outbound/channel-current-revision.out-port.ts) 取得當前在席版本，依政策期限及版本決定收錄與披露。[Delivery](../../src/contexts/communication/ports/outbound/notification-group-notification-sources.out-port.ts) 只讀通知所需事實，排程與送達分別驗證。

### Cross-repository Issue follow-up

- **MUST** On first execution or an uncommitted retry, verify same Owner, current management eligibility, full read access at both ends, closed source Issue and destination creation eligibility. Commit the [receipt](#model-20) and destination Issue exactly once in one transaction.
- **MUST** On receipt reads and successful replays, match the original actor, resources and both ownership generations with current full read access at both ends. Match the title on replay.
- **MUST NOT** Create Issues or change receipts on read or replay, or treat a workflow job claim as business success.

### Activity

- **MUST** Supply scope and read facts to [Human](resource.invariants.md#ports-3) for group resolution and participation decisions. Preserve [Activity](#scope-20) Operation IDs, observation storage and event contracts. Commit accepted observations, pairing, receipts and required events in one attempt.
- **MUST** Map only source-authorized fields of linked Human, Financial, Physical or Information results into Activity through admitted contracts. Verify list, detail and totals after revocation, repeated delivery and missing source results. Exclude storage metadata and never write a second resource history or decide source status from the timeline.
- **MUST** Publish checkout times and the observed resource and affiliation generations without coordinates. Keep review decisions outside Activity and Workflow Runs.

<a id="model-40"></a>

### Collaboration inbox and group delivery

- **MUST** Decide [IssueClosed group delivery](#scope-34) separately from inbox receipt. Recheck repository visibility, archival state, Account binding generation, capability and presence before sending.
- **MUST** Verify details and counts for different recipients of the same source and after revocation when changing inbox behavior.
- **MUST** Verify old events, resubscription, departure and loss of eligibility before delivery when changing event consumption or group delivery.
- **MUST** Restore notification threads using inbox flag-transition rules; Repository Watch and source Issue events retain their respective contracts. [Model](#model-23) · [Ports](repository.invariants.md#ports-7)
- **MUST** Keep Watch and notification threads as personal state; source assignments and resource read eligibility follow [Resource Relationship](../../src/contexts/domain-map.md#resource-relationship).
- **MUST NOT** Treat delivery records as read eligibility.
- **MUST** Let the Notification inbox own recipient relevance, subscription policy, reason and personal Thread state. Merge effects for the same recipient and source resource; track independent source streams without comparing their versions. Recheck current source eligibility before consumption and disclosure.

<a id="model-41"></a>

### Content

- **MUST** Validate references against fixed revisions and check current read and action eligibility against actual User Repository or Organization Repository ownership. Verify access revocation separately from physical deletion.
- **MUST NOT** Publish download locations without authorization or hard-delete under active retention constraints.
- **SHOULD NOT** Duplicate original attachments for transient LINE parsing.
- **MAY** Use native Storage for named revision retention after approval of an independent retention purpose.
- **MUST** Keep announcements and conversations in Repository. Authorize source access, Owner eligibility and archival state. Preserve original evidence.
- **MUST** Apply source authorization and ownership generations per aggregate item; verify deduplication, revocation and invalidation. Remove withdrawn announcements from collections immediately.

<a id="model-42"></a>

### Group conversations and evidence

- **MUST** Match policy generation and source revision for parsing writeback, human decisions and source withdrawal. Locate attachments by message identity and source time; recheck authorization between download and provider calls.
- **MUST NOT** Substitute group membership for resource authorization or treat confirmation as downstream fact creation.
- **SHOULD** First verify edits, replay, rescheduling and withdrawal in a single-group case preserving source identity.
- **SHOULD NOT** Guess authors during historical backfill or retain original transcripts downstream.
- **MAY** Provide minimal invalidation facts by source revision when named invalidation consumers exist.
- **MUST** Apply source permissions to group collection, review, tools and summaries. Keep current and legacy writes in conversation. Verify IAM binding and resource generations in the transaction.
- **MUST** Select daily digest items from reauthorized rows at commit using the slot in the current group policy time zone (UTC fallback). Verify local midnight independently of the UTC dispatch schedule.
- **MUST** Use [Resource.Information](resource.model.md#domain-information-model) contracts for files, fixed revisions, knowledge, source authorization and retention.

### 角色、來源狀態與參與

[庫操作](../../src/contexts/collaboration/domain/repository-access.policy.ts)以同一快照的 IAM 有效角色與來源狀態判定。公開或具名摘要不授予完整讀權。封存保留角色與管理員的存取管理資格，停止分類、寫入與維護。個別命令仍須檢查來源限制。

[Issue 參與](../../src/contexts/collaboration/domain/repository-issue-participants.service.ts)只從工作及留言事實推導。指派篩選只能縮小可讀集合。通知候選人須再檢查當前讀權。

## 情境與判斷

### Group Chats and Evidence

Within Channel, `conversation` maintains policies, sources, and human decisions; `confirmed-item` derives usable items from valid evidence and maintains confirmed conversation dates and reminders. Notification’s `daily-digest` manages subscriptions and digest windows. Repository supplies current repository eligibility. Channel checks evidence, Notification checks subscription windows, and Channel.Conversation enforces inference budgets. For collection and review start with [Conversation Use Cases](../../src/contexts/communication/application/channel-operate-conversation.command.ts); for reads and disclosures consult [Queries](../../src/contexts/communication/application/channel-read-conversation-projections.query.ts). See [Conversation Architecture](../design/line/ARCHITECTURE.md) for cross-module transactions.

### Personal Announcement Inbox Reads

The personal inbox retains its complete-result contract. Account and candidate repository discovery use existing sources. Candidate accounts, deduplicated candidate repositories, and announcement candidates each have an engineering capacity of 500. Read announcements using the remaining candidate budget within the same source authorization snapshot, retrieving one extra record to determine overflow. Exceeding the limit returns `limit` (HTTP 422), disclosing neither partial lists nor read receipts. Only complete results are sorted by original publication time and identifier; receipts are read in the same snapshot in batches of at most 100 documents and compared with current announcement revisions. Internal query costs of account and repository discovery require separate acceptance; the entire RPC is not claimed to read only 501 documents.

### Location and Activity Implementation Entry Points

First read [Responsibilities and Fields](#model-28), [Operation Terminology](#language-4), and [Implementation Sequence](#cases-8). Target designs in diagrams do not imply production activation.

| Question                            | Entry Point                                | Diagram                                         |
| ----------------------------------- | ------------------------------------------ | ----------------------------------------------- |
| How do sources and storage connect? | [Current Deployment](#cases-4)             | architecture-beta                               |
| How are rules divided?              | [Module Design](#cases-8)                  | classDiagram                                    |
| Who provides the center point?      | [Location](#domain-location-cases)         | flowchart                                       |
| When is location rejected?          | [Geofence](#domain-geofence-cases-3)       | flowchart                                       |
| How does a request become a fact?   | [Action](#domain-action-cases-4)           | sequenceDiagram                                 |
| Which state transitions are valid?  | [Activity](#domain-activity-cases-5)       | stateDiagram-v2                                 |
| Which records change together?      | [Activity Model](#domain-activity-cases-2) | erDiagram                                       |
| How is automation distinguished?    | [Actions](#domain-actions-cases)           | [Workflow Separation](#domain-actions-cases-11) |

<a id="cases-4"></a>

#### Responsibility boundary

Belongs to `repository`. See [Charter](#scope) for business boundaries and [Domain Map](../../src/contexts/domain-map.md) for cross-domain relationships.

#### Domain modules

- [Knowledge Entries](resource.model.md#domain-information-knowledge-entry-cases)
- [Text Announcements](#domain-content-cases)
- [File Revisions](resource.model.md#domain-information-file-cases)
- [Group Chat Evidence](channel.model.md#domain-conversation-cases)
- [Confirmed Items](channel.model.md#domain-confirmed-item-cases)
- [Daily Summaries](notification.model.md#domain-daily-digest-cases)

- [Collaboration Inbox](notification.model.md#domain-inbox-cases)
- [Repository Watching](notification.model.md#domain-subscription-cases)
- [Group Delivery Eligibility](#domain-delivery-cases)
- [Repositories and Ownership](#domain-repository-cases)
- [Issue Lifecycle](#domain-issue-cases)
- [Issue Relationships](#domain-issue-relation-graph-cases)
- [Discussions and Answers](#domain-discussion-cases)
- [Labels](#domain-label-cases)
- [Milestones](#domain-milestone-cases)
- [Wiki Revisions](#domain-wiki-cases)
- [Location Positioning](#domain-location-cases)
- [Check-in and Check-out](#domain-activity-cases)
- [Contribution Statistics](#domain-insights-contribution)
- [Activity Statistics](#domain-insights-pulse)
- [Workflows](#domain-actions-cases)
- [Traffic Observations](#domain-insights-cases)
- [Branches](#domain-version-control-branches-cases)
- [Version Commits](#domain-version-control-commits-cases)
- [Resource Forking](#domain-version-control-fork-cases)
- [Pull Changes](#domain-review-cases)
- [Push Changes](#domain-version-control-push-cases)
- [Version Tags](#domain-version-control-tags-cases)

<a id="cases-6"></a>

#### Current Activity Topology

One application handles both entry points. The diagram shows logical wiring; transactions and event handling run within the modular monolith. See [Operation Entry Points](repository.invariants.md#ports).

- Repository Application；MINI App；LINE Messaging。
- Operations (in Repository Application); Activity Adapter (in Repository Application); Firestore.
- MINI App → Operations；LINE Messaging → Operations；Operations → Activity Adapter。
- Activity Adapter → Firestore。

Retain this deployment when extracting pure rules. Source transactions persist necessary pending deliveries together; independent consumer failures do not roll back established activity.

Source stops disclosing → Revalidate required evidence; Revalidate required evidence (any source missing) → Mask protected derived content; Revalidate required evidence (all remain valid) → Check current reader eligibility.

#### Cross-layer Acceptance

| Synthetic Case                                                                        | Expected Observable Result                                                                 |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Same person checks in concurrently at two available repositories                      | At most one pairable session, with no new success event on failing side                    |
| Authorization remains valid, retry same receipt, intent, and generation               | Return existing success without repeated commit                                            |
| Different fingerprint for same fingerprinted receipt, or different receipt generation | Receipt decision conflict, old data unchanged                                              |
| Geofence enabled but no usable distance                                               | location-required; no new session or success receipt                                       |
| Attempt to pair old session after source transfer                                     | New generation cannot check out an old session                                             |
| Read lists or coordinates after revocation                                            | Recheck read access without leaking protected evidence                                     |
| New check-out with enterprise affiliation                                             | Verify generation, time, required pending deliveries, and absence of coordinates in events |

Verify transaction concurrency and authorization separately using [Integration Entry Points](repository.invariants.md#ports) and emulators.

<a id="cases-8"></a>

#### User Journey and Delivery Scope

The person initiates check-in/check-out from MINI App or a bound group. The diagram below focuses on [Activity Transaction](../../src/contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-attendance.server.ts) decision order.

- Current eligibility and specified expected generation pass? (No) → Reject or conflict; Current eligibility and specified expected generation pass? (Yes) → Existing receipt?; Existing receipt? (Yes) → Reconcile without duplicate writes.
- Existing receipt? (No) → Repository archived?; Repository archived? (Yes) → Reject or conflict; Repository archived? (No) → Geofence decision.
- Geofence decision (missing location, insufficient accuracy, or out of range) → Return corresponding location error; Geofence decision (not configured or passes) → Pairing valid?; Pairing valid? (No) → Reject or conflict.
- Pairing valid? (Yes) → Atomic commit, reread session according to permissions.

The first phase accepts compatibility with existing behavior. Movement and rest lifecycles remain candidate designs pending decision.

- [ ] Preserve resource identity and revalidate access after transfer, including operation and test paths.

#### Activity Phase Acceptance and Open Decisions

- [ ] Record legacy data, receipts, and compatibility baselines of both entry points, including test paths.
- [ ] Check error precedence, boundary values, and units after separating location and geofence.
- [ ] Verify cross-repository contention, transfers, revocation, delayed commands, and event deduplication.
- [ ] Decide whether movement and rest require valid check-in, whether overlap is allowed, and how unfinished intervals are handled on check-out.
- [ ] Decide authorization, location requirements, time sources, offline retries, data retention, and event visibility for each of the four new intents. Do not create production routes or backfill history before approval.

<a id="domain-action-cases"></a>

## Repository / action

### Operation Intent (Candidate)

Name (singular Action) → Operation intent; Name (plural Actions) → Automation workflows; Operation intent (current writes) → Check-in and check-out; Operation intent (queries) → list and participation.

#### Operation Intent (Candidate) · ARCHITECTURE

Group commands → Named operations; MINI App → Named operations; Trusted boundary provides identity → Named operations; Named operations → Activity controls commits; Named operations → Singular Action does not reference Actions Run.

#### Operation Intent (Candidate) · SPEC

The current entry point is handled by Activity. MINI App check-out must specify `sessionId`; group check-out uses `requestedAt` to prevent delayed commands from matching a later check-in. Both entry points retain the [Activity Receipt Decision](#domain-activity-cases-3).

<a id="domain-action-cases-4"></a>

#### Current Write Sequence

Activity executes this sequence. MINI App and LINE validate their respective inputs; transport forms are omitted from the diagram. Only initial acceptance creates facts; resending the same intent does not rewrite them, and conflicts retain the original receipt.

- MINI App or LINE → Named operation: Submit the operation and request identifier
- Named operation → Activity transaction: Pass trusted identity and intent
- Activity transaction → Firestore: Read eligibility and source generation
- If: Eligibility fails or specified expected generation differs
  - Activity transaction → Named operation: Reject
- Otherwise: Eligibility and generation checks pass
  - Activity transaction → Firestore: Read the receipt
  - If: Receipt already exists
    - Activity transaction → Named operation: Return success if identical, or conflict if different
  - Otherwise: New request
    - Activity transaction → Activity transaction: Check archival, geofence, and valid session transitions
    - If: Valid
      - Activity transaction → Firestore: Atomically commit session, metrics, receipt, event, and required pending deliveries
      - Firestore → Activity transaction: Commit complete
      - Activity transaction → Named operation: Success
    - Otherwise: Invalid
      - Activity transaction → Named operation: Reject without creating success facts
- Named operation → MINI App or LINE: Return operation result

#### Operation Intent (Candidate) · TODO

- [ ] Separately verify same key and input, same key with changed location, generation changes, and historical receipts.

<a id="domain-actions-cases"></a>

## Repository Actions Domain Contract

Actions uses official GitHub documentation as the basis for product semantics and user experience; IAM evaluates resource access, and named Integrations wire external execution.

- Manual trigger → Public Snapshot inventory; Explicit Owner configuration → Daily at UTC 03:00; Explicit Owner configuration → Issue closure.
- Daily at UTC 03:00 → Public Snapshot inventory; Issue closure → Public Snapshot inventory; Public Snapshot inventory → Enable/disable, cancel queued runs, rerun.
- Public Snapshot inventory → Fixed artifacts and Run details.

Internal source event subscriptions also exist. Generic multi-Job execution, external Runners, YAML, and reusable Actions remain out of scope.

### One-time Operation Scheduling (MVP)

Scheduling is neither equipment allocation nor attendance, nor a separate Workflow Run mechanism. Rich Menu and Actions pages share the [Shortcut Entry Point](../../src/interfaces/app/pages/quick/quick-appointment.route.tsx), currently limited to project.task.create. A scheduled appointment stores the user, Repository, Owner generation, to-do name, earliest execution time, and request identifier; retries reuse the original record. Existing scheduleAppointments stores appointments and terminal states, retaining management eligibility and creation rules from the source to-do operation. At maturity, revalidate the account, source, and generation, then commit the to-do and terminal state in one transaction; cancellation is limited to pending appointments. Rejection is terminal, while transaction errors leave the appointment pending. Do not backfill or rewrite historical data.

The current [Schedule Entry Point](../../src/bootstrap/operations/repository/actions/repository-scheduled-actions.server.ts) processes at most 20 records per round and scans daily at UTC 03:00; the specified time is a lower bound, not a punctuality guarantee. No recurring schedules, arbitrary Operation dispatch, result pushes, or workforce observability have been added. Actual deployment frequency requires separate confirmation.

### Automation Catalog

The [Catalog](../../src/contexts/collaboration/domain/repository-actions-automations.service.ts) stores stable identifiers and event mappings. When adding subscriptions, verify [Wiring](../../src/bootstrap/events/bootstrap-repository-event-bus.server.ts) together. Pending deliveries use existing subscription names; plan migration before renaming.

- [Timing Rules](../../src/contexts/collaboration/domain/repository-actions-attempt-timing.vo.ts) are shared by queuing, completion, reruns, execution details, public statistics, and internal receipts. Written times must be representable as ISO timestamps and correctly ordered. Historical details omit invalid timestamps. Public statistics may include queue time separately; internal averages include only receipts with both intervals complete. Missing values do not change counts or conclusions.
- Public Workflows can be filtered, measured, and inspected through execution records. Manual, daily, and closure triggers share the same snapshot inventory. Persistence reads and [Public contracts](../../src/contexts/collaboration/contracts/repository-actions-read-action-runs.contract.ts) share the [Trigger Catalog](../../src/contexts/collaboration/domain/repository-actions-automations.service.ts); event names alone cannot identify rerunnable Runs. Actual configuration and operation permissions are returned by repository queries.
- Related business automations describe only supported rules. Repository determines collaboration, assignment, mentions, and LINE group notifications, and provides milestone dates and read eligibility. Account determines achievements and evaluates [Personal Deadline Reminders](iam.model.md#scope-15) through shared scheduling, saving delivery receipts. Finance determines check-out submission eligibility. Subscriber identities, financial results, and delivery records are not disclosed here.
- Internal closure receipts are for source observability only and excluded from public lists, details, and output contracts. [Repository Scheduling](../../src/bootstrap/operations/repository/actions/repository-scheduled-actions.server.ts) handles pending event deliveries, pending Runs, and due snapshots. Account deletion, cross-source reminders, and message delivery retain their respective handlers.

### Resources and Ownership

- A Workflow belongs to exactly one Repository. A Repository can have multiple Workflows, and a Workflow can have multiple Workflow Runs. Its stable identifier must remain traceable across renames; enabling and disabling are named operations.
- Workflow Run records one triggered execution, storing its trigger source, actor or system identity, input, and actual Workflow version used. Rerunning appends an Attempt under the same Run, retains previous execution results, and distinguishes the original trigger actor from the rerun actor.
- Job results belong to a particular Attempt, while Step results belong to a particular Job. Logs and Artifacts are execution artifacts located through their owning execution record; retention follows their contracts.
- If a reusable Action is needed, define it as an independent execution unit referenced by a Step, explicitly recording source and version. Cross-repository reuse requires a named contract and separate checks of source policy and execution repository permissions.
- Do not conflate Actions, Workflow, Workflow Run, and IAM Action. Actions is the name of a tab and capability; IAM Action is the operation intent in authorization evaluation.

### Operations and Authorization

- Define preconditions and authorization separately for reading, manual triggering, cancellation, rerunning, enabling, and disabling. Manual triggering requires Repository Write capability and an explicitly manually runnable Workflow. At commit, recheck current eligibility, Repository state, Workflow version, and policy.
- Preserve Run state and conclusion. The current single atomic Job allows direct cancellation while queued; a completed Attempt must not be rewritten to another conclusion. Retrying the same trigger intent must not create a second Run. Concurrent reruns must not reuse Attempt sequence numbers.
- Reading states, logs, and artifacts follows current IAM decisions, including direct links and reads after revocation. Execution identity uses explicit, least-privilege resource permissions. Reruns must check current policy and must not obtain additional permissions through historical records. Secrets must not appear in persisted inputs, logs, artifacts, or the browser.
- Disabling a Workflow or archiving a Repository prevents new triggers and retains lawfully readable history. How an in-progress Attempt terminates, completes, or is preserved must be explicitly defined and accepted by the use case.
- Do not replace triggering, cancellation, or reruns with generic CRUD, or present fabricated execution results as production capabilities.

### Navigation and Acceptance

- Actions is a top-level Repository tab, following GitHub's Workflow filtering, Run list, and Run detail hierarchy. Details use stable Run IDs; when actual execution data exists, present results by Attempt, Job, and Step. App Pages assemble public Repository Features, Routes wire pages, and use cases maintain authorization and state transitions.
- Actions check-in and check-out are initiated by manual buttons next to the repository name and call named Activity operations directly, retaining session receipts and location authorization. Attendance records use `/actions/activity`, create no Workflow Run, and provide neither scheduling nor reruns. Workflow lists include only workflows in the public catalog; internal Issue closure records appear in neither lists nor direct details. Internal subscribers listen for `issue.closed`. The closure transaction saves the source event and each subscriber's pending delivery record under the [Parent Event Bus Contract](#scope-21). After commit, Actions records the Run, and Account independently determines personal achievements. Failures retain pending deliveries. Vercel Cron retries daily; production configuration requires CRON_SECRET. Public Snapshot inventory event and time triggers use the named contracts below; other trigger types require separate operation contracts.
- Read caching uses Repository-owned Query Keys that include the signed-in principal and Owner. Actions UI and workspace revocation handling share the same prefix. [Current Wiring](#scope)
- Do not expose arbitrary code execution without production execution capabilities and permission boundaries.
- Avoid prebuilding YAML compatibility layers, a Marketplace, or self-hosted Runners without concrete use cases.

<a id="domain-actions-cases-6"></a>

### Internal Subscription Observability

Retain existing public Workflow catalog policies. The source observer records DeliveryAttempt for actual Issue closure delivery: success is committed in the same transaction as the Run receipt, and an independent observation transaction after an error must not overwrite the same success fact or prevent original pending delivery recovery. Maintain/Admin can read stored aggregates; individual internal Run details are not public. Average duration is measured from subscription start until persistence or error observation; error proportion represents only observed delivery attempts, not Job or Runner billing or terminal failure rate. See [Insights Specification](../design/repository/insights/ui-spec.md) for retention and limits.

### Minimal Executable Slice

[manual-workflow.ts](../../src/contexts/collaboration/domain/repository-actions-manual-workflow.policy.ts) binds the snapshot definition and typed inventory to the [execution aggregate](../../src/contexts/collaboration/domain/repository-actions-execution.aggregate.ts).
The definition pins the workflow ID, version and accepted triggers.
A queued attempt starts before success. An active attempt may wait and resume with its original start.
Only an open attempt can be cancelled. Only a terminal attempt can be retried.
The queue identifies the repository, run and attempt. Starting retains the queue entry.
Recovery may repeat a pure inventory read. Completion checks current authority and attempt identity
before committing the result and removing the entry together. Automatic inventory runs start and
finish inside the source transaction. Snapshot inventory has no human waiting step.

[Application Flow](../../src/contexts/collaboration/application/repository-manual-workflow.command.ts) handles authorization, queuing, completion, cancellation, and reruns. Run/Attempt is the sole result source; Job/Step/Log/Artifact present actual results rather than maintaining separate work states. Queued and automatic execution share the pinned inventory outcome and ownership-generation comparison, without merging their distinct execution and acknowledgment transactions. Each Run has at most 10 Attempts; reruns use the original Commit rather than the latest HEAD. The public catalog includes only snapshot-inventory; internal source subscriptions remain unavailable for external execution. See [API Inventory](../../src/interfaces/routes/api/README.md) and [Operation Inventory](../development/operations.md) for entry points and operation IDs.

### Jobs and partial retries

Each attempt records ordered jobs, their prerequisites and numbered steps.
The [job evaluator](../../src/contexts/collaboration/domain/repository-actions-jobs.service.ts)
rejects cycles, unknown dependencies and duplicate identifiers before executing any step.
Ready jobs run in declaration order. Normal work requires successful prerequisites.
Failure handlers can observe upstream failures. Always steps may run after a failure
without clearing it. These steps are pure and bounded by the source transaction.

Snapshot inventory checks revision history and document eligibility independently.
Both must succeed before document and character counts become an artifact.
The existing rerun command accepts `failed_only: true` for a failed attempt with job evidence.
It retries failed jobs and their transitive dependants, including conditional work.
Independent successes retain their originating attempt number. The default reruns all jobs.
The same authorization, request receipt, pinned revision and ten-attempt limit apply.

### Automatic Triggers

`repository.workflow.configureTriggers` configures daily and issueClosed using current Owner management permission, configuration revision, and request receipt; both are disabled by default. The daily window retains existing Vercel Hobby Cron (starting at UTC 03:00, with no minute-level guarantee), and overdue recovery coalesces missed windows. An independent named consumer processes source closure events in the delivery transaction; only events occurring after configuration qualify. Execution depends on the configuring actor's current Owner/Write eligibility, source ownership generation, enabled Workflow, and unarchived Repository, using the fixed Commit of the default branch at that time. Run ID is uniquely determined by repository, workflow, and source event ID or due window; results and delivery acknowledgment or the next window are committed atomically. The original actor field stores the configuring actor, while the source event Actor is stored separately. Revocation stops automatic execution; re-enabling or disabling invalidates old authorization revisions. Only existing bounded Snapshot inventory is executed; arbitrary code is not supported.

### Workflow and Attendance Separation

Direct references: [commands/actions/manual-workflow.ts](../../src/contexts/collaboration/application/repository-manual-workflow.command.ts), [ports/out/actions/manual-workflow.ts](../../src/contexts/collaboration/ports/outbound/repository-manual-workflow.out-port.ts), [read-action-runs.ts](../../src/contexts/collaboration/ports/outbound/repository-read-action-runs.out-port.ts).

#### Workflow and Attendance Separation · ARCHITECTURE

The UI may share navigation, but not authorization, receipts, or state machines. A Workflow result cannot prove a user's attendance.

Check workflow definitions separately from individual execution results. A retry adds an Attempt under the same Run and preserves the workflow snapshot for that execution.

Pure decision cases, without enabling any new workflow (completed failure, fewer than ten attempts, retry not before completion) → Retain Run and workflow snapshot, append queued Attempt, and clear conclusion; Pure decision cases, without enabling any new workflow (not completed or already ten attempts) → Reject.

<a id="domain-actions-cases-11"></a>

#### Workflow and Attendance Separation · SPEC

Personal attendance and automation results on the same page can be inspected separately.

Operation purpose (personal attendance) → Named Activity operation; Operation purpose (execute automation) → Actions Workflow; Named Activity operation → Query activity sessions; Actions Workflow → Query Run and Attempt.

After a synthetic account manually checks in, verify the Activity operation does not directly create a manual Workflow Run. Rerunning an existing workflow should not produce attendance records.

- [ ] Distinguish workflow definitions from individual execution results, including operation and test paths.

#### Workflow and Attendance Separation · TODO

- [ ] Verify /actions/activity is separate from workflow history, with no scheduled attendance entry point.

<a id="domain-activity-cases"></a>

## repository / activity · Check-in and Check-out

### Activity Facts and Pairing

The file structure follows the [Current Resource/Human Source](resource.model.md#domain-human-model); Repository Activity retains operational intent and result mapping.

When check-out is rejected, investigate session, intent, and location. Every new check-in and check-out requires a fresh location stored with the session. Enabled fences additionally constrain distance and accuracy.

Check-out rejection troubleshooting: no valid check-in or a session is still active in another repository; specified session does not match or group command was too early; when geofencing is enabled, also check missing location, insufficient accuracy, or location outside the geofence.

<a id="domain-activity-cases-2"></a>

#### Responsibility boundary

Repository retains Activity public entry points and records; participation commands and queries are executed by [Human](resource.invariants.md#ports-3). See the [Charter](#scope) for business boundaries and [Domain Map](../../src/contexts/domain-map.md) for cross-domain relationships.

Direct references: [group-check-in.ts](../../src/contexts/communication/application/channel-group-check-in.command.ts).

<a id="domain-activity-cases-3"></a>

#### Activity Facts and Pairing · ARCHITECTURE

Logical entity diagram; fields are domain projections, not SQL table definitions. USER and REPOSITORY represent external identifiers; LOCATION_EVIDENCE is embedded as two nullable snapshots. The pointer references repository, Owner, generation, and session, with user as the unique key.

- USER 1 to 0..n SESSION : records; REPOSITORY 1 to 0..n SESSION : owns; USER 1 to 0..1 ACTIVE_CHECK_IN : holds.
- SESSION 1 to 0..1 ACTIVE_CHECK_IN : referenced_by; SESSION 1 to 0..1 LOCATION_EVIDENCE : checkInLocation; SESSION 1 to 0..1 LOCATION_EVIDENCE : checkOutLocation.
- SESSION：string id、string subject、number checkedInAt、number checkedOutAt、number ownerGeneration；ACTIVE_CHECK_IN：string userId PK、string ownerId、string repositoryId、string sessionId、number ownerGeneration；LOCATION_EVIDENCE：number latitude、number longitude、number accuracy、number capturedAt。

[Transaction](../../src/contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-attendance.server.ts) simultaneously creates or updates the session, sets or deletes the pointer, and creates receipts, events, and required pending deliveries. Coordinates must not be included in [Public Events](../../src/contexts/operations/contracts/workforce-activity.schema.ts).

Personal activity preserves established times, location evidence, and historical sessions; globally, at most one check-in is eligible for pairing. See the Charter for applicable subjects and delivery stages.

If the user has never checked in and there is no valid paired session, a new check-out request returns `conflict`, with no session or success facts written.

After successful check-out, retry with the same `requestId`. The transaction first verifies current eligibility and the specified expected generation, then reconciles. Archival only blocks new writes.

- Receipt matches current Owner generation? (No) → conflict, retain original receipt; Receipt matches current Owner generation? (Yes) → Receipt has fingerprint?; Receipt has fingerprint? (Yes) → Request fingerprint matches?
- Receipt has fingerprint? (No) → Both action and requestedSession match?; Request fingerprint matches? (Yes) → ok, no repeated commit; Both action and requestedSession match? (Yes) → ok, no repeated commit.
- Request fingerprint matches? (No) → conflict, retain original receipt; Both action and requestedSession match? (No) → conflict, retain original receipt.

The fingerprint covers action, specified session, group request time, and location. Compare historical receipts lacking a generation as 0, without fabricating fingerprints. If a new request is used for check-out when no valid session remains, pairing returns `conflict` and cannot close the original session again.

<a id="domain-activity-cases-4"></a>

#### Activity Facts and Pairing · SPEC

In [`checkInOutDecision`](../../src/contexts/operations/domain/workforce-attendance-participation.aggregate.ts) input, `null` means no valid source and `undefined` means a corrupted pointer.

- Valid session resolved in transaction (corrupted pointer) → conflict; Valid session resolved in transaction (none) → New operation; New operation (check-in) → Allow check-in.
- New operation (check-out) → conflict; Valid session resolved in transaction (other repository) → conflict; Valid session resolved in transaction (this repository) → New operation.
- New operation (duplicate check-in) → conflict; New operation (MINI App check-out) → Specified session matches?; New operation (group check-out) → Request time not earlier than check-in?
- Specified session matches? (No) → conflict; Request time not earlier than check-in? (No) → conflict; Specified session matches? (Yes) → Check-out time is the later of now and check-in time.
- Request time not earlier than check-in? (Yes) → Check-out time is the later of now and check-in time.

Concurrent submissions must leave only one accepted effect.

- Note (same user, worksite B): Both repositories are operable, geofencing passes, and generation is unchanged
- Same user → Worksite A: Check in
- Worksite A → Same user: Create session a
- Same user → Worksite B: Check in directly
- Worksite B → Same user: conflict; a stays valid, no compensating check-out
- Same user → Worksite A: Check out specifying a
- Worksite A → Same user: Close a
- Same user → Worksite B: Check in with a new request
- Worksite B → Same user: Create session b

<a id="domain-activity-cases-5"></a>

#### Current Session Lifecycle

Even an unclosed old session may lose pairing eligibility after an Owner generation change.

Initial → Paired : CheckedIn; Paired → Closed : CheckedOut; Paired → Historical : Owner generation change; Closed → End; Historical → End.

#### Travel and Rest (Candidate)

The diagram below is an unadopted historical proposal. The current [Human Specification](resource.model.md#cases) permits overlap, and check-out is independent of interval states.

The candidate assumes travel and rest are mutually exclusive within a valid session, with check-out possible only after returning to Ready. Adoption requires a decision.

Initial → Ready : CheckedIn; Ready → Traveling : TravelStarted; Traveling → Ready : TravelEnded; Ready → Resting : BreakStarted; Resting → Ready : BreakEnded; Ready → End : CheckedOut.

If overlap is allowed, model them as two independent intervals and verify interleaved endings. Rejections and identical retries add no transitions.

- [ ] Verify handling of check-out without prior check-in, including operation and test paths.

#### Activity Facts and Pairing · TODO

- [ ] Confirm unmatched old records are not rewritten, each user has at most one valid pointer, and public events contain no coordinates.

<a id="domain-content-cases"></a>

## repository / announcement · Text announcements

Direct references: [manage-announcement.ts](../../src/contexts/collaboration/application/repository-manage-announcement.command.ts), [manage-restricted-announcement.ts](../../src/contexts/collaboration/application/repository-manage-restricted-announcement.command.ts), [announcement-store.ts](../../src/contexts/collaboration/domain/repository-content-announcement.repository.ts).

Verify announcement read eligibility for restricted sources.

Announcement published at version v (withdraw) → withdrawn, increment version; withdrawn, increment version (operate with old version) → Reject overwrite; withdrawn, increment version (reread with old ID) → Recheck current read access; Recheck current read access (recipient revoked) → Cannot obtain content.

### Personal inbox and read state

[Announcement queries](../../src/contexts/collaboration/application/repository-read-announcement-feed.query.ts) first combine candidates from personal, organization, and direct grants and recheck read access in the same snapshot. Withdrawn content cannot enter the inbox. Read state applies only to the specified version of the source generation. Verify edits, withdrawal, revocation, and rejection when the full-read limit is exceeded.

<a id="domain-delivery-cases"></a>

## repository / delivery · Group delivery eligibility

Direct references: [line-group-issue-closed.ts](../../src/contexts/communication/application/notification-line-group-issue-closed.handler.ts), [group-notification-sources.ts](../../src/contexts/communication/ports/outbound/notification-group-notification-sources.out-port.ts).

Public unarchived source queues Issue closure notification → Binding still valid before sending or on retry?; Binding still valid before sending or on retry? (No) → Stop delivery; Binding still valid before sending or on retry? (Yes) → Source still public and unarchived?; Source still public and unarchived? (No) → Stop delivery; Source still public and unarchived? (Yes) → Recheck delivery eligibility.

### Revocation and cancellation

[Scheduling and pre-send checks](../../src/contexts/communication/application/notification-line-group-issue-closed.handler.ts) share IAM's effective capability window and determine recipient eligibility based on current Repository state. Enqueuing work grants no ongoing read access. Cover stopping delivery after departure and deduplication on redelivery.

<a id="domain-discussion-cases"></a>

## repository / discussion · Discussions and answers

Direct references: [manage-discussions.ts](../../src/contexts/collaboration/ports/outbound/repository-manage-discussions.out-port.ts), [ports/out/insights/read-insights.ts](../../src/contexts/collaboration/ports/outbound/repository-read-insights.out-port.ts), [queries/insights/read-insights.ts](../../src/contexts/collaboration/application/repository-read-insights.query.ts).

Accepting an answer requires checking a valid comment and version in the same discussion. Only changing selection increments collaboration revision and publishes an event; repeat acceptance follows original discussion version contract. Announcement publishing adds maintenance eligibility checks within current transaction; replay compares creation-time hash, and legacy records compare original fields. No replay after withdrawal.

- [ ] Verify the discussion to which an answer belongs, including operation and test paths.

<a id="domain-geofence-cases"></a>

## Repository / geofence

### Geofence policy (candidate)

Radius configured? (No) → Caller skips decision; Radius configured? (Yes) → Upstream validates radius, distance, and accuracy; Upstream validates radius, distance, and accuracy → Pass all three in meters.

#### Geofence policy (candidate) · ARCHITECTURE

Current transaction → Receipt and archive checks; Receipt and archive checks → Call geofence policy; Call geofence policy -. If separation approved .-> This module owns pure function; This module owns pure function → Preserve public exports and transaction sequence.

<a id="domain-geofence-cases-3"></a>

#### Geofence policy (candidate) · SPEC

Current decision belongs to [Human](../../src/contexts/operations/domain/workforce-attendance-check-geofence.specification.ts). Candidate interface prompts for location when absent, increased accuracy for crossing or externally tangent intervals, and return to range when fully outside. A possible-distance interval fully within radius or internally tangent passes geofence; continue Activity pairing checks.

- Radius configured? (No, transaction skips geofence) → Continue pairing decision; Radius configured? (Yes) → Distance present?; Distance present? (No) → location-required.
- Distance present? (Yes) → d - a > r; d - a > r (Yes) → outside-geofence; d - a > r (No) → d + a > r.
- d + a > r (Yes) → location-inaccurate; d + a > r (No) → Continue pairing decision.

##### checkGeofence cases for 100-meter radius

Independent model classifies containment, intersection, and separation of possible distance and allowed intervals. With 5-meter accuracy, 95 and 105 meters correspond to internal and external tangency. Tests cover tangent points, both sides, and zero accuracy error, calibrated with the wrong decision that tangency means out of bounds.

- Location accuracy error a (5 meters) → Distance d; Location accuracy error a (0 meters) → Distance d; Distance d (missing) → location-required.
- Distance d (94 or 95) → undefined, still check pairing eligibility; Distance d (96 or 105) → location-inaccurate; Distance d (106) → outside-geofence.
- Distance d (100) → undefined, still check pairing eligibility; Distance d (101) → outside-geofence.

#### Geofence policy (candidate) · TODO

- [ ] If approved, regress existing boundary cases and separately verify transaction wiring for unconfigured radius and kilometer conversion.

<a id="domain-insights-cases"></a>

## repository / traffic · Traffic observations

Direct references: [observe-visit.ts](../../src/contexts/collaboration/application/repository-observe-visit.command.ts), [ports/out/insights/read-insights.ts](../../src/contexts/collaboration/ports/outbound/repository-read-insights.out-port.ts), [queries/insights/read-insights.ts](../../src/contexts/collaboration/application/repository-read-insights.query.ts).

Same UTC day, same visitor (visit IDs A and B) → Two visits, one visitor; no deduplication across days; Same UTC day, same visitor (replay identical ID and content) → Do not increment count; Same UTC day, same visitor (reuse ID with different visitor) → conflict.

Domain deduplicates by observation ID, limits daily volume, and defines retention window. [Query projection](../../src/contexts/collaboration/application/repository-traffic.query.ts) combines Community and Traffic over the same day sequence. Only Traffic queries passing management eligibility calculate source and segment details.

<a id="domain-insights-contribution"></a>

## repository / contribution · Contribution statistics

### Responsibility boundary

Same creator opens Issues across Repositories, attributed by server creation time, closure date irrelevant → Creation time and creator present?; Creation time and creator present? (No) → Exclude; closure time is not a substitute; Creation time and creator present? (Yes, completed year) → Include UTC year start, exclude next year start and later; Creation time and creator present? (Yes, current year) → From UTC year start until earlier of next day midnight and next year start, exclusive of end.

- [ ] Recalculate contributions for the same period from source records, including operation and test paths.

<a id="domain-insights-pulse"></a>

## Insights (Pulse) domain contract

- Insights is a read-only Repository activity summary. Pulse summarizes Issue closure activity. [GitHub Pulse](https://docs.github.com/en/repositories/viewing-activity-and-data-for-your-repository/using-pulse-to-view-a-summary-of-repository-activity)
- Query by stable Repository ID and validated time interval. Each metric must explicitly define counted events, time fields, and interval boundaries.
- Source resources maintain their own activity facts. Insights aggregates from source data and restricts data used in summaries, counts, and details according to IAM authorization.
- Verification covers interval boundaries, isolation across Repositories, and statistics after revocation.
- Querying Insights must not modify source resources.

- Reader → Pulse: Submit Repository identity and UTC interval
- Pulse → Source: Verify full read access
- When applicable: Authorized
  - Pulse → Source: Retrieve interval events in same read transaction
  - Pulse → Pulse: Filter check-ins/checkouts by original Owner affiliation and current membership before naming participants
  - Pulse → Reader: Summary within authorized scope

[Domain](../../src/contexts/collaboration/domain/repository-insights-pulse.service.ts) defines UTC statistics intervals. [Application Query](../../src/contexts/collaboration/application/repository-read-pulse.query.ts) checks read access first, filters all source events with same interval, then derives participants, Issue counts, and closure details. Persistence queries only events in specified range.

Four closure events for same Issue, window includes from and excludes until (one millisecond before from, until) → Exclude; Four closure events for same Issue, window includes from and excludes until (from, one millisecond before until) → Count two events, one Issue after deduplication.

cover source returning one extra event on each side.

<a id="domain-issue-relation-graph-cases"></a>

## repository / issue-relation-graph · Issue relationships

Repository owns the [graph rule](../../src/contexts/collaboration/domain/repository-issue-relation-graph-issue-relations.service.ts). IAM supplies actor eligibility. The [command](../../src/contexts/collaboration/application/repository-manage-issue-relations.command.ts) resolves both endpoints and any replacement parent. The [writer](../../src/contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-relations.server.ts) rechecks access, resolves stable Issue IDs and checks the same-kind graph in one transaction. For reparenting, exclude only the replaced edge from the candidate snapshot. Commit its removal, the new edge and the graph version together.

[Persistence contract](../../src/contexts/collaboration/contracts/repository-persistence.api.ts) · [Write port](../../src/contexts/collaboration/ports/outbound/repository-manage-issue-relations.out-port.ts). Read references: [ports/out/insights/read-insights.ts](../../src/contexts/collaboration/ports/outbound/repository-read-insights.out-port.ts), [queries/insights/read-insights.ts](../../src/contexts/collaboration/application/repository-read-insights.query.ts).

Reject self-links and directed cycles within each kind. A sub-issue has at most one parent. A parent may have 100 direct children. The longest resulting root-to-leaf path may contain eight edges, including the new edge and the deepest path below the child. Blocking relationships can have multiple incoming edges and do not inherit these tree limits.

Existing same-type edges A → B → C (add C → A) → Cycle: reject both parent-child and dependency; Existing same-type edges A → B → C (add D → B as second parent) → Reject in parent-child mode; Existing same-type edges A → B → C (add D → B as acyclic dependency) → Allow in dependency mode.

- [x] [Graph Oracle](../../tests/oracles/repository/repository-issue-relations.oracle.test.ts) checks ordered and reversed snapshots, self-links, cycles, parent count, width and depth.
- [ ] Verify the public operations with real actor eligibility, including concurrent revocation. The pure Oracle covers only the graph decision.

[Dependency endpoints](../../src/contexts/collaboration/domain/repository-issue-relation-graph-dependency-insights.service.ts) compare authorized Repositories with actual Issue ownership; unknown legacy state is not counted as closed.

<a id="domain-issue-cases"></a>

## Issue Domain Contract

- An Issue belongs to exactly one source Repository. Stable IDs are used for cross-resource relationships, and display numbers are interpreted within Repository scope. Issue owns its content, assignment, execution, verification, closure, and reopening.
- The [Issue Relationship Graph](#domain-issue-relation-graph-cases) manages edges between endpoints. Sub-issues express decomposition relationships from Issue to Issue, with at most one direct parent per child. Reject self-links and cycles. When reparenting, checks for parent uniqueness and acyclicity must share the consistency boundary of the write, including concurrent commits.

- Issue relationships (cross-repository decomposition) → At least Triage in both repositories; At least Triage in both repositories (create a sub-issue) → Also require issue creation permission in the destination repository; At least Triage in both repositories (attach existing sub-issue) → Validate the complete cross-repository graph.
- Triage on command endpoint, read access on the other endpoint → Unique pair per direction; One direct parent, at most 100 direct children per parent, at most 8 levels → Reject self-links and cycles; Unique pair per direction → Reject self-links and cycles.
- Reject self-links and cycles → Determine visibility of each endpoint independently; One direct parent, at most 100 direct children per parent, at most 8 levels → During concurrent reparenting, parent uniqueness and acyclicity checks must succeed together with the write.

[Creation and Comment Receipts](../../src/contexts/collaboration/domain/repository-issue-publication.policy.ts) first verify the original intent. When a creation request is retried after issue revisions, restore mentions only from the first-version event of the same Issue in the same repository. Comment retries must match the original text receipt and the comment must not have been deleted; do not recompute mentions, advance collaboration revisions, or emit events again.

Evidence references are restricted to the same repository.

- Support independent Issue creation or referencing file revisions in the same repository. Document blocks can reference issues through ResourceRef; the reference does not change work state.
- [Cross-repository Follow-up Work](#model-20) explicitly creates an Issue in another repository of the same Owner from a closed source Issue, preserving the original Issue without creating parent-child or blocking relationships. Identify retries with [Success Receipts](../../src/contexts/collaboration/domain/repository-issue-follow-up.service.ts).
- Preserve both endpoint Issues when removing decomposition or dependency relationships. Closing a parent changes only that parent. Issue closure must distinguish Done, Not planned, and Duplicate. Project field synchronization remains a target; if a same-Owner Project later enables Issue status synchronization and the options comply with the [Project Item Contract](project.model.md#domain-planning-project-item), update the Issue through the source use case. All of these operations retain existing fulfillment acceptance.

### Target Transfer Model

- Independent transfer command → Open, same Owner, and authorized in both repositories?; Open, same Owner, and authorized in both repositories? (No) → Reject; Open, same Owner, and authorized in both repositories? (Yes) → Private source transferred to a public repository?
- Private source transferred to a public repository? (Yes) → Reject; Private source transferred to a public repository? (No) → Handle repository-local relationships invalidated by the transfer before committing; Handle repository-local relationships invalidated by the transfer before committing → Retain stable ID and assign a number in the destination repository.
- Retain stable ID and assign a number in the destination repository → Reauthorize the source; historical acceptance retains its original evidence.

[Issue Read Model](../../src/contexts/collaboration/domain/repository-issue-detail.entity.ts) retains independent revisions for source work, comments, and timeline. [Views](../../src/contexts/collaboration/domain/repository-issue-select-issue-view.service.ts) filter only authorized data; [Participants](../../src/contexts/collaboration/domain/repository-issue-participants.service.ts) aggregate known authors, current assignees, and comment authors without granting read eligibility.

### Verification

- Acceptance covers cross-repository attachment, relationship removal, cycles, and concurrent reparenting. Two competing writes must not create two parents for one child or form a cycle.

Direct references: [edit-issue.ts](../../src/contexts/collaboration/application/repository-edit-issue.command.ts), [run-follow-up.ts](../../src/contexts/collaboration/application/repository-run-follow-up.command.ts), [manage-issue.ts](../../src/contexts/collaboration/ports/inbound/repository-manage-issue.in-port.ts).

Acceptance covers source isolation for same-numbered Issues and valid state transitions.

Successful CloseIssue on IssueDetail produces IssueClosed; successful ReopenIssue produces IssueReopened. Handle only the same Issue; rejection produces no success event.

- [ ] Compare states of same-numbered Issues in two repositories to confirm that closure only affects the target Issue, including operation and test paths.

[Participation Oracle](../oracles/repository/issue-participation.md) checks assignment selection and stable participant IDs independently of access.

<a id="domain-label-cases"></a>

## repository / label · Labels

Direct references: [manage-labels.ts](../../src/contexts/collaboration/contracts/repository-application.api.ts), [read-labels.ts](../../src/contexts/collaboration/ports/outbound/repository-read-labels.out-port.ts).

Two Repositories have same-name labels, target is R1 Issue (specify valid R1 label) → Create relationship in R1; Two Repositories have same-name labels, target is R1 Issue (specify R2 label) → Reject; no relationship or timeline write.

- [ ] Check identities of same-name labels across Repositories, including operation and test paths.

<a id="domain-location-cases"></a>

## repository / location · Location positioning

### Location resolution

Direct references: [read-location.ts](../../src/contexts/collaboration/application/repository-read-location.query.ts).

#### Location resolution · ARCHITECTURE

Transaction reads Repository settings → Resolve using sitePoint according to address rules; Resolve using sitePoint according to address rules → Calculate distance in kilometers; Calculate distance in kilometers (multiply by 1000 only once) → Send meters to Geofence.

- addressCenter null or undefined? (Yes) → Parse legacy address; addressCenter null or undefined? (No) → Parse only specified center; empty string does not fall back; Parse legacy address & parse only specified center; empty string does not fall back → Valid source coordinates?
- Valid source coordinates? (No) → Coordinates and distance missing, do not substitute zero; Valid source coordinates? (Yes) → Obtain latitude and longitude; Obtain latitude and longitude (valid observed point) → Calculate distance; same point is zero kilometers.
- Obtain latitude and longitude (missing valid observed point) → Distance missing.

- [ ] Verify distance results when an address lacks coordinates, including operation and test paths.

#### Location resolution · TODO

- [ ] Compare absent center, empty string, identical coordinates, and legacy address format; verify historical evidence unchanged.

<a id="domain-milestone-cases"></a>

## repository / milestone · Milestones

### Responsibility boundary

Assign milestone to R1 Issue; check Repository ownership by identity → Milestone belongs to R1 and is valid?; Milestone belongs to R1 and is valid? (Yes) → Create reference by identity; matching name is insufficient; Milestone belongs to R1 and is valid? (No, e.g. R2 milestone) → Reject and retain original reference.

- [ ] Verify which Repository each Issue and milestone belongs to, including operation and test paths.

<a id="domain-repository-cases"></a>

## repository / repository · Repositories and ownership

[Governance](../../src/contexts/collaboration/domain/repository-governance.policy.ts), [authorization changes](../../src/contexts/collaboration/domain/repository-grants.policy.ts), and [directory disclosure](../../src/contexts/collaboration/domain/repository-directory.service.ts) use only current facts. See [create-repository.ts](../../src/contexts/collaboration/application/repository-create-repository.command.ts), [manage-version-control.ts](../../src/contexts/collaboration/application/repository-manage-version-control.command.ts), [manage-issue.ts](../../src/contexts/collaboration/ports/inbound/repository-manage-issue.in-port.ts).

[Authorization directory](../../src/contexts/collaboration/domain/repository-grants.policy.ts) checks assignments against source Owner and current Team generation. Organization settings retain grant order; single-Repository rosters retain Team order. IAM still determines effective permissions.

[Management use cases](../../src/contexts/collaboration/application/repository-manage-repository.command.ts) distinguish Owner from Maintain and determine available commands by source eligibility. Compare Repository ID and direct assignments before and after transfer.

Transfer preserves Repository ID and clears Teams, direct roles, and summary read rights of the old source. Reevaluate summary and activity eligibility separately under the new source. Users with only original organization baseline permissions lose access.

[Removal rules](../../src/contexts/collaboration/domain/repository-definition.factory.ts) first exclude versions belonging to other Repositories and history that must be retained. Adapter checks one record per rule, stopping at the first blocking fact. On passing, [use case](../../src/contexts/collaboration/application/repository-manage-repository.command.ts) must still verify cross-source evidence and prepare dereferencing.

<a id="domain-review-cases"></a>

## repository / pull · Pull changes

Direct references: [manage-version-control.ts](../../src/contexts/collaboration/application/repository-manage-version-control.command.ts), [store.ts](../../src/contexts/collaboration/ports/outbound/repository-store.out-port.ts).

Create Pull Request: Both HEADs equal? (Yes) → Reject creation; Create Pull Request: Both HEADs equal? (No) → Record source and target HEADs; Record source and target HEADs → Both endpoints still match snapshot at merge time?; Both endpoints still match snapshot at merge time? (Yes) → Continue merge checks; Both endpoints still match snapshot at merge time? (No, even if only target advances) → Reject advancing target with stale snapshot.

- [ ] Compare source and target revisions, including operation and test paths.

<a id="domain-version-control-cases"></a>

## Repository data version control

[Branches](#domain-version-control-branches-cases) name a position in a repository. [Commits](#domain-version-control-commits-cases) preserve immutable snapshots and parentage. [Push](#domain-version-control-push-cases) verifies the expected head and ancestry. [Tags](#domain-version-control-tags-cases) identify retained revisions.

A [fork](#domain-version-control-fork-cases) preserves lineage under a new repository identity. A [pull request](#domain-review-cases) belongs to the base repository and fixes both observed heads. The [creation model](../../src/contexts/collaboration/domain/repository-version-state.aggregate.ts) remains with the repository because the initial branch and repository must agree at creation.

The [command](../../src/contexts/collaboration/application/repository-manage-version-control.command.ts) coordinates current access and expected state through the [store](../../src/contexts/collaboration/ports/outbound/repository-store.out-port.ts). Verify stale heads, foreign lineage and replay against the source transaction.

<a id="domain-version-control-branches-cases"></a>

## repository / branches · Branches

main and review both point to C1 (fast-forward main to descendant C2) → main points to C2; review still points to C1; main points to C2; review still points to C1 (use C1 again as expected HEAD of main) → Reject; no new branch value, snapshot unchanged.

- [ ] Verify referenced commits before and after moving a branch, including operation and test paths.

<a id="domain-version-control-commits-cases"></a>

## repository / commits · Version commits

Direct references: [manage-version-control.ts](../../src/contexts/collaboration/application/repository-manage-version-control.command.ts), [manage-issue.ts](../../src/contexts/collaboration/ports/inbound/repository-manage-issue.in-port.ts), [store.ts](../../src/contexts/collaboration/ports/outbound/repository-store.out-port.ts).

Same lineage: root C1 has an empty parent set → Child commit C2 has C1 as first parent ID; C2 has C1 as first parent ID (read C1) → Traceable to root; C2 has C1 as first parent ID (referenced parent cannot be read) → Broken chain; do not treat as root; C2 has C1 as first parent ID (specify itself or another lineage as parent on commit) → Creation fails.

- [ ] Check relationship between a commit and its parent revisions, including operation and test paths.

<a id="domain-version-control-fork-cases"></a>

## repository / fork · Resource forks

Direct references: [manage-version-control.ts](../../src/contexts/collaboration/application/repository-manage-version-control.command.ts).

- [ ] Verify fork source and new resource identity, including operation and test paths.

<a id="domain-version-control-push-cases"></a>

## repository / push · Push changes

- Note (request A, request B): C2 and C3 are both valid descendants of C1
- Request A → Branch HEAD: Expect C1, advance to C2
- Branch HEAD → Request A: Success, HEAD is C2
- Request B → Branch HEAD: Expect C1, advance to C3
- Branch HEAD → Request B: Recheck fails, HEAD remains C2
- Note (request A, request B): Reversing the order still accepts only the first valid push

- [ ] Check handling of a stale base revision, including operation and test paths.

<a id="domain-version-control-tags-cases"></a>

## repository / tags · Version tags

Tag points to C1 (branch advances to C2) → Tag still points to C1; Tag points to C1 (create same-name tag) → conflict; Tag points to C1 (delete with mismatching expectedCommitId such as C2) → Reject, retain tag pointing to C1.

- [ ] Verify revision referenced by the tag, including operation and test paths.

<a id="domain-wiki-cases"></a>

## repository / wiki · Wiki revisions

Direct references: [read-wiki.ts](../../src/contexts/collaboration/ports/outbound/repository-read-wiki.out-port.ts).

Same path updated from v1 to v2 (specify v1) → Retrieve v1 subject to read access; Same path updated from v1 to v2 (no revision specified) → Retrieve current v2 subject to read access; Same path updated from v1 to v2 (after archival) → History remains readable subject to access; reject new writes.

- [ ] Recheck previous revision after updating a page, including operation and test paths.
