# Repository

Repository 涵蓋業務資源管理及[內容治理](#content)。庫內工作與對話共用來源識別、讀權和歸屬世代。公告、群聊證據、已確認事項與摘要各守自己的版本與狀態，採納仍由目的用例決定。

Repository 提供來源身分與歸屬 → 庫內工作、活動及已成立事件；Resource.Information 持有庫內檔案與固定版次 （證據來源）→ Repository 持有 Issue 證據引用與來源庫授權；庫內工作、活動及已成立事件 → Project 依自身用例採用；庫內工作、活動及已成立事件 → Repository 收件匣依自身用例採用。

[模型](model.md) · [操作與驗收](ports.md) · [子域與跨域關係](../domain-map.md)

庫的管理入口由 [Repository 用例](application/commands/repository/manage-repository.ts)裁定操作與結果。IAM 提供當前資格，持久化僅依同次交易讀得的版本與來源規則提交。

## 版本控制與庫內協作

[資料版本控制](model.md#資料版本控制最小-domain-module)提供 Branch、Fork、Pull Request、Commit 與 Push 的正式具名操作、授權交易及 Repository Content、Branches、Commits、Fork 及 Pull requests 頁面。目前版本化獨立的 Data documents（純文字、JSON 物件、JSON 陣列及區塊文件），避免另立 File／Wiki 的當前狀態或繞過其來源授權；不遷移既有內容，不複製或回滾 Issue、Discussion、IAM、活動及證據。

### Issue 生命週期、讀取與驗收

Issue 的清單視圖共用來源庫讀取契約。建立交易保存伺服器驗證的建立者與建立時間。建立、指派、結案、重開及新增留言更新活動時間，重送留言沿用原有時間。本文或留言的 `@{帳戶 ID}` 提及在寫入時核對帳戶存在且可讀來源庫，每則內容核對前 20 個不同帳戶。舊資料缺少建立者、活動或提及紀錄時保留未知，正常新寫入可補上後續活動。[清單入口](../../app/pages/repository/issues/issues-route.tsx) · [寫入交易](../../bootstrap/dependencies/repository/firestore/issue.server.ts) · [瀏覽器驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/repository-issues.spec.ts)

[Issue 領域模型](domain/issue/issue.ts)決定指派、關閉及重開。[協作決定](domain/issue/work-state.ts)整合當前指派資格、事件版次與時間軸，持久化端在同一次交易記錄其結果。Discussion 的採納、取消採納、關閉及重開由[Discussion 領域模型](domain/discussion/discussion.ts)決定。[問答關閉後的操作](#discussion-與回答採納)與[回覆規則](#留言反應與衍生-issue)見各節。

Repository 是資源的來源歸屬與協作邊界。Issue 使用穩定 ID 與庫內編號。現行個人／組織授權由平台 Session 對應，具有完整 Repository 讀權者可在未封存的庫開立 Issue，Triage 及以上角色可指派、關閉或重開。

驗收：同庫兩次並行送出同一建立意圖時只留下同一 Issue。新意圖分配不同編號。不具管理權時不能變更工作狀態。Project 收錄及解除不改變 Issue 的來源庫或識別。

Issue 資源 API 使用 Owner、來源庫 ID 及庫內編號定位。Owner 與庫的歸屬錯配時讀寫均回傳 404；操作者仍取自 Session。

### 容器操作與建立重送

容器驗收涵蓋個人所有者或有效組織 Owner 從清單建立、改名與刪除空庫。每次成功後重讀清單；改名保留 ID，重新載入仍顯示新名稱。非 Owner 寫入、重名、刪除仍含 Issue 的庫一律拒絕。刪除空庫後，清單與原 ID 的 Issue 查詢均無法取得該庫。

- 建立、改名後核對清單。改名保留庫 ID，重載仍見新名稱。
- 刪除空庫後，清單與原 ID 的 Issue 查詢均找不到該庫。

建庫、首次提交、空庫刪除與建立請求重送依[容器生命週期與意圖](#統一治理契約容器生命週期與意圖)判定。Project 的建立入口以操作者、選用的 Organization 與請求 ID 對帳，同一請求可重讀先前建立的專案。兩者的資源識別與重送結果屬現有契約。[Repository 建立入口](../../bootstrap/operations/repository/repository/repositories.server.ts) · [名稱交易](../../bootstrap/dependencies/repository/firestore/repository.server.ts) · [Project 建立入口](../../bootstrap/operations/project/project/create-project.server.ts)

### Issue 操作與工序模板

[Issue 規則](domain/issue/README.md) · [建立與管理契約](application/commands/issue/manage-issue.ts)

工序模板可手動輸入，也可由已登入的使用者從 PDF 或圖片擷取模板名稱及按順序排列的工序。[候選格式](contracts/operations/issue/issue-template.input.ts)與編輯表單共用名稱 120 字、最多 50 道工序、每道 512 字的限制。辨識時可缺名稱或沒有工序，儲存時名稱及工序皆須有值。辨識結果只帶入編輯表單，確認儲存才寫入個人模板庫。[模板頁面](../../app/features/repository/issue-template/issue-templates.tsx) · [工序辨識入口](../../routes/functions/repository/issue/recognize-issue-template.functions.ts)

### Repository Access 與頁面入口

Repository Access 的現有 HTTP 契約在同一入口處理 `inspect`、預設權限及團隊授權。`inspect` 提供同一管理範圍的版本及可用團隊，異動先套用相同的存取檢查，再以提交時的版本決定是否接受寫入。[入口](../../routes/api/handlers/repository/access/manage-access.http.server.ts) · [用例](application/commands/access/access-policy.ts) · [過期版本驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/application/access/manage-access.test.ts)

Repository 相關資源的交付狀態與新增能力驗收見[Repository 資源基準 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/resource-lifecycle.test.ts)。

頁面定位、導覽及接線入口見[Repository 頁面與導覽契約](../../app/layouts/repository/repository-route.tsx)。

### 摘要可見性與所有權移轉

[設定摘要可見性](application/commands/repository/set-visibility.ts)後，訪客可從容器網址或[公開查詢](application/queries/repository/read-public-container.ts)讀取標題。頁面與 HTTP API 共用此查詢。查詢依來源可見性只回傳標題，未公開與查無資料共用同一結果。來源內容、收錄及成員資料維持原有授權。

[所有權移轉](application/commands/repository/transfer-repository.ts)要求操作者同時管理來源與目的所有者帳戶。保留來源身分、檔案版本及 Project Item，移轉後由新所有者決定是否重新公開。

### Actions 與 Insights

Actions 預設列出執行紀錄。選擇工作流程後才顯示觸發條件，只有具執行權限且流程已啟用時才讀取分支。清單與詳情共用 Workflow Run 查詢。正式網址以 Owner 及庫 ID 定位；清單接受 Workflow 篩選，詳情以 Run ID 定位。在同一交易驗證來源庫的歸屬與讀取權。HTTP 接入解析資源與篩選並驗證 Session，Composition 注入 Firestore 讀取 Port，查詢依來源庫讀取權返回結果。UI 以登入主體、Owner、Repository 及 Run 或 Workflow 篩選定位快取。工作區收到存取變更時，以同一登入主體及 Owner 範圍刷新或重設。[HTTP Adapter](../../routes/api/handlers/repository/actions/read-action-runs.http.server.ts) · [查詢](application/queries/actions/read-action-runs.ts) · [Query Key](../../app/features/repository/query-keys.ts)

Insights 的七天用量依當下讀取權與可見流程目錄計算同庫 Run 數。目錄為空時顯示「目前沒有開放的業務工作流程」。Issues 的五種清單投影沿用議題讀取結果；清單與詳情共享操作授權。 [用量契約](contracts/operations/actions/read-actions-usage.contract.ts) · [Issues 視圖](domain/issue/select-issue-view.ts)

### Discussion 與回答採納

Discussion 建立時由 Adapter 在配置編號的交易內讀取分類、驗證所屬庫。Domain 依分類格式判定能否採納答案，初始開啟、無答案、版本 1。

關閉問答凍結留言與反應。庫未封存時，具管理資格者仍可採納同討論未刪除的留言或取消採納。只更新答案指向與討論版本，保留關閉狀態、留言內容及留言版本。版本衝突在來源交易內拒絕。

具來源庫讀取權的操作者可依分類、標題或編號及開關狀態瀏覽討論，預設顯示開啟討論。發文、留言或回覆更新最近活動時間，來源交易保證留言與時間同時保存。缺少時間的舊討論按編號排序，首次新增留言後納入活動排序。

### 留言、反應與衍生 Issue

Issue 與 Discussion 的留言讀取保留已保存的作者、時間及穩定識別；缺少的歷史中繼資料保持未知，不回填。Issue 詳情依留言時間與當前來源庫已保存的指派、關閉事件及後續重開、解除指派、標籤、里程碑指派／解除事實呈現線性時間軸。來源狀態或分類交易原子記錄真正的轉移；不使用事件投遞執行歷史記錄，也不推測沒有可讀來源的舊歷史。Discussion 依同一討論的頂層留言引用呈現單層討論串，重送須符合原作者、本文及父留言。採納答案仍引用原留言。呈現不改變留言、回覆或採納的寫入政策。

留言異動須在未封存庫核對單筆版本。Discussion 關閉須先重開，已採納留言須先解除採納。Issue 工作狀態不限制作者管理留言。

- 作者仍具完整來源庫讀權才可編輯或刪除本人留言。未知作者、他人或已刪除留言不可自行異動。
- 管理者不能編輯他人留言。既有 write 或以上管理角色僅可經獨立審核移除操作刪除他人留言，來源交易須重驗資格。
- 刪除清空所有本文，保留穩定識別、刪除標記與回覆關係。管理移除另存操作者及移除標記。不得回覆或採納已刪除留言。原建立意圖摘要防止重送覆蓋編輯或復活留言。
- 活躍留言編輯保留最近 20 個實際被替換版本的原文、替換者與時間，依當前來源讀權查閱。顯示歷史缺失，不回填。修訂不推進 Issue／Discussion 狀態版本，來源寫入與活動時間共同提交。Issue 留言提及沿用既有讀權驗證。

Issue 與 Discussion 留言反應使用八種固定類型，同一留言、目前操作者與類型的關係唯一；新增、取消各有具名操作及冪等效果，須在同一交易確認來源庫讀權、未封存及有效留言。Discussion 關閉後反應唯讀；Issue 不受工作結案限制。讀取只投影各類型數量及目前查閱者自身反應，刪除後不揭露反應。反應持久化於來源留言的 commentReactions 子集合，不是新根資源；不推進留言版本或活動時間。Discussion 本文、留言及回覆沿用 [Issue 提及驗證](#issue-生命週期讀取與驗收)，修訂後採當次有效提及；不新增通知政策。Issue、Discussion、Wiki 共用禁用原始 HTML 與遠端圖片的 Markdown 呈現，編輯預覽不改寫原始文字。

Issue 可有本文及獨立留言。具完整來源庫讀權者可在未封存的庫留言，每筆留言綁定 Issue、操作者與請求識別；留言不推進 Issue 狀態版本。管理者從 Discussion 建立 Issue 時，由來源交易讀取討論標題、本文與穩定 ID，使用 Issue 的既有編號配置，保留討論、回答與原留言。討論詳情可重讀同庫衍生 Issue 的連結。

討論、留言與衍生 Issue 的驗收見 [Discussion 交易 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/discussion/manage-discussions.test.ts)、[Issue 跨域契約 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/discussion-issue-contract.test.ts)與[瀏覽器操作 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/repositories.spec.ts)。

### 建立 Issue 時的標籤複製

文件及其文字區塊可引用庫內標籤。從區塊明確建立 Issue 時，交易核對目前分支 HEAD、文字位置及分類權限，保留來源座標，僅首次複製文件與該區塊仍有效的同庫標籤聯集。後續互不連動。

從討論建立 Issue 時，在首次建立的交易內複製來源標籤指派。之後兩端可各自調整標籤；重送原建立請求會保留後續編輯。[GitHub 從討論建立 Issue](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-an-issue#creating-an-issue-from-discussion)

### 具名單庫讀取

具名單庫讀取由該庫管理者授予既有 UID。首版範圍為庫目錄及可直接載入的庫摘要；子資源操作仍各自核對原有資格。具名授權有獨立版本，單庫撤銷只移除直接來源；移轉清除舊 Owner 的具名授權並使讀者快取失效。封存庫只可撤回既有直接授權。[設定入口](../../app/features/repository/access/named-access.tsx) · [並行與隔離驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-named-access.test.ts) · [直接網址與撤權 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/named-access.spec.ts)

### 庫內工作與活動

Issue 本文及留言每次最多解析二十個不同提及帳戶。來源交易確認可見性。Pulse 使用 UTC 日界，重關可增加事件數，同一 Issue 只計一次。[領域實作](domain/issue/mentions.ts) · [相關構件](domain/pulse/pulse.ts) · [交易與驗收](ports.md)

## 收藏契約

- **MUST** 收藏是 User 對 Repository 的關係，以穩定的 `userId` 與 `repositoryId` 識別。同一組關係至多有一筆有效收藏。收藏與取消收藏由 Repository 用例處理，重送與並行寫入須維持唯一性。
- **MUST** 寫入時以可信身分取得操作者，並檢查目標 Repository 的存取權。收藏不授予資源存取權。
- **MUST** Repository 提供收藏狀態、收藏數與個人的收藏儲存庫清單。清單、摘要與相關計數須遵守目前的來源授權，避免揭露不可讀的儲存庫。

- **MUST** Profile 熱門儲存庫依頁面主人擁有、查閱者可列出的庫排名，按收到的收藏數遞減，同分按名稱與穩定 ID 排序，最多六筆。僅可讀摘要的庫只揭露名稱，不揭露收藏數；可見名單中沒有可顯示的收藏數大於零時，標題使用 Repositories。[收藏驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/star/set-star.test.ts)

[GitHub Stars](https://docs.github.com/en/get-started/exploring-projects-on-github/saving-repositories-with-stars)

## 個人貢獻

Repository 以 Issue 的建立者與伺服器建立時間計算一次建立貢獻，涵蓋該人在其他所有者的庫建立的 Issue。缺少建立資料的舊 Issue 不計。過去一年與指定曆年都按 UTC 日界統計。[明細期間](domain/contribution/period.ts)取指定日或月與查詢期間的交集，包含起點、不含終點。年度總數、每日格子、月份摘要與明細依查閱者當前的 Issue 讀取權過濾。公開容器摘要或具名摘要權限不授予 Issue 活動讀取權。[查詢與撤權驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/contribution/read-contributions.test.ts)

### 協作洞察

貢獻者頁共用當前查閱者、Owner 與庫的版本查詢及 Issue 建立統計。依 UID 合併 Issue 建立、本庫文件 Commit 與可讀 PR 建立次數，不重計繼承的提交或每份檔案。跨庫 PR 仍須兩端可讀。Fork 數僅指目前查詢可見的結果（最多檢查 32 個候選），套用搜尋與週別後重算。

貢獻查詢選填 `includeCommunity`。啟用時在同一唯讀交易核對來源與查閱者，只列仍具完整讀權的收藏者和庫級訂閱者，排除僅參與討論者；不回傳收藏分類或通知政策。各關係採完整讀取上限 500，超限拒絕不完整投影。收藏、關注與取消後依查閱者和庫重查。歷史貢獻者不要求仍在名冊內。

### Repository Location

Repository 可保存一個選填地址。管理者在「設定 → 地址」儲存、替換或清除地址，可輸入文字或由地圖選取經緯度，確認後才儲存；封存後唯讀。已授權的儲存庫頁面可顯示地址，包含直接授權的讀者。移轉時地址隨穩定 Repository ID 保留。公開摘要仍只回傳名稱。缺少地址的舊文件無須遷移。[地址規則](domain/location/address.ts) · [操作驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/repository-address.spec.ts)

「儲存庫位置」保留獨立頁面。[位置查詢](application/queries/location/read-location.ts)以目前庫為 A，從使用者可讀的個人或組織庫選擇 B。伺服器在同一唯讀交易驗證兩端的 Owner 與完整讀權。公開或僅摘要權限不能查詢。交易結束才呼叫外部服務。查詢不會建立 Workflow、寫入打卡位置或修改圍籬。

- [位置規則](domain/location/location.ts)優先採用已確認座標，兼容地址欄直接保存的經緯度。測距需要座標或氣象無法辨識縣市時，純文字地址交由 Google Geocoding 尋找唯一且完整的結果。Google Static Maps 使用兩端座標，地圖失敗仍可顯示球面直線距離。結果以公里表示，打卡換算成公尺。
- 開啟位置頁即依地址辨識縣市。有座標且地址未指明縣市時，以 Google Geocoding 反查臺灣行政區。中央氣象署只接收縣市。無法唯一判定時不預設地點。外部服務需設定 CWA_API_KEY、GOOGLE_MAPS_API_KEY（Geocoding、Static Maps），互動式選址另用 VITE_GOOGLE_MAPS_BROWSER_KEY。
- 經確認的中心獨立保存。關閉圍籬只移除半徑，清除地址才同時移除中心。既有無中心的資料不自動回填。舊 Tools 氣象與測距頁面、GET 協定已移除，位置頁僅提交儲存庫識別。

每個 Repository 保留一個主地址，另可儲存最多 19 個有座標的地點。主地址供既有氣象、測距和導航使用。各地點可獨立啟用一個打卡圍籬。地址文字與圍籬中心分開儲存。管理者先在「地址」選取地圖位置或輸入經緯度，再於「圍籬」啟用限制並設定正整數公尺半徑。變更地址文字時，須確認沿用原座標或指定新位置。圍籬啟用期間，設定頁會保留半徑，並要求先停用圍籬才能清除地址或座標。兩頁共用同一組地點與治理版本，版本過期時須重讀再編輯。既有以地址經緯度設定的圍籬仍可打卡。簽到與簽退在活動交易中讀取目前圍籬，要求定位精度範圍完全位於任一啟用的圓內（含邊界）。清除地址時一併清除座標。未啟用圍籬時保留原有打卡流程。[地址設定](../../app/features/repository/location/repository-address-settings.tsx) · [活動驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/activity.spec.ts)

Issue 的 HTTP 資源以 Owner 與 Repository ID 定位，以庫內編號讀取單筆、留言、關閉與重開。建立與留言沿用請求識別，狀態切換沿用版本檢查，所有操作使用原有 Repository 存取政策。[API 路由](../../routes/api/README.md) · [瀏覽器驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/repository-issues.spec.ts) 應用內清單、詳情與寫入沿用現行具名入口及來源授權。HTTP 依資源定位、查詢與命令順序接入。詳情在來源交易內按 Repository ID 與 Issue Number 查找，對當前可讀的來源關係才投影摘要。[查詢契約](contracts/operations/issue/issue-resource.ts) · [命令契約](contracts/operations/issue/manage-issue.input.ts)

### 個人收藏清單

收藏（Star）方便日後取用，關注（Watch）決定接收哪些通知。兩者都不授予存取權，協作者名單只顯示有效角色及授權來源。

Repository 擁有私人清單名稱，同名建立可安全重送。分類記錄在操作者既有的收藏關係上。取消收藏會同步移除該關係的分類，刪除帳戶會清理其清單。瀏覽其他人的 Stars 時，依觀看者授權取得可讀儲存庫，並略去清單名稱。語言篩選依現有檔案最新版檔名的副檔名辨識。

Wiki 重新命名與改版、Repository 可見性由 POST RPC 接入；當前頁面傳入的 subject、資源權限與版本均沿用各自的用例與持久化邊界。 [Operation 入口與行為驗收](../../../docs/development/operations.md#傳輸入口與意圖的雙向對照)

Wiki 儲存原始文字。讀取目前或歷史版本與編輯預覽使用同一套 Markdown 顯示規則。原始 HTML 以文字顯示，圖片顯示替代文字，連結限 HTTP 和 HTTPS。JavaScript、TypeScript、JSON 與 Shell 程式碼區塊使用語法上色。[Wiki 入口](../../app/features/repository/wiki/repository-wiki.tsx) · [瀏覽器驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/repositories.spec.ts)

### Repository Activity 與具名關係

[群組打卡](../resource/application/commands/human/group-check-in.ts)依綁定、啟用時間、在席與當前來源授權選出唯一儲存庫。依 LINE destination 和 event ID 去重，拒絕也留下結果。活動變更、事件、[收據](../../infrastructure/persistence/repository/firestore/group-check-in.server.ts)與待回覆工作共同提交，重送不再執行。

所有儲存庫在名稱旁提供 Actions 的手動簽到與簽退，從「自動化 → 打卡紀錄」查閱場次。[Human](../resource/ports.md#human-參與配對)判定資格與重送，Activity 在同一交易保存紀錄。個人庫（含 Fork）限本人，組織庫限具完整庫讀權的現行成員。Fork 依自己的歸屬與場次判定，同庫分支共用場次。個人庫不啟用組織的簽退審核或 LINE 群組打卡。查詢未完成或拒絕時不顯示操作。簽到記錄伺服器時間與可用位置，簽退配對同一筆簽到；未配對紀錄是已成立事實，不是未履行的出勤或工時義務。紀錄、配對指標、重送收據及事件在同一交易提交。`participation` 查詢按 Owner、目前授權及日期範圍，去重取得參與者，並按臺北簽到日期彙總活動日曆。[活動入口](../../routes/functions/repository/activity/repository-activity.functions.ts) · [交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/activity.test.ts)

有讀權的組織成員可在啟用能力的 LINE 群組為本人打卡。群組入口與 MINI App 共用來源授權、圍籬、活動交易及事件。群組簽退以操作者的進行中場次為目標，延遲抵達的指令不可簽退在指令之後建立的場次。[LINE 接入](../../bootstrap/operations/line-messaging/line-group-interaction.server.ts) · [閉環驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/line-group-notifications.spec.ts)

Repository Contributor 依可讀來源庫內 Issue 的 createdBy 與成果數量彙總。單庫查詢在同一讀取交易核對請求指定的 Owner 與操作者的讀權，歸屬不符回傳無此資源。[查詢入口](../../routes/functions/repository/contribution/read-contributions.functions.ts) · [歸屬與撤權驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/contribution/read-contributions.test.ts)

Profile Contribution Graph 依相同來源的建立日期統計。具名存取管理的 collaborators 清單由 IAM 對目前 Owner、組織成員及直接授權帳戶的有效讀權推導。上述查詢均不保存名單或統計副本。

Repository Participants 可在 Pulse 所選期間查閱。Issue 關閉與指派事件使用 actorId，歷史指派缺少操作者時不以接收者代填。活動事件只對目前 Owner 範圍內有活動讀權的查閱者生效。Issue 詳情則由來源 Issue 的作者、目前指派與留言作者推導 Participants。[Repository 查詢](application/queries/repository/list-participants.ts) · [Issue 查詢](../iam/domain/relationship/collaboration.ts)

個人及組織庫共用同一 Repository ID、定位與生命週期。直接角色與團隊角色由庫文件保存。IAM 以授權時的組織及 Repository 快照決定能力。直接摘要讀者、公開摘要及業務成果各自具備獨立的可見性規則。

Repository 事件與訂閱投遞工作同筆建立。排程以獨立游標每次輪巡最多 40 個待送識別，按待送數分配每筆至多 8 頁的配額，總計至多 40 頁，訂閱效果與工作刪除或分頁游標推進由同一消費交易提交。失敗或中斷的工作保留至下輪。

## Repository Event Bus

需要獨立業務反應的命令，將狀態、穩定事件 ID 及各訂閱者的待投遞紀錄原子提交。訂閱者只在當次回呼使用交易範圍，持久效果與投遞確認原子提交。投影依來源庫當下讀權與事件發生時間計算，Run 和重試次數只用於執行追蹤。[公開事件契約](contracts/index.ts) · [失敗與並行重送 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/issue-achievement.test.ts)

## 資源與活動範圍

Repository 的來源 Owner 為 User 或 Organization。Issue、Discussion、Wiki 各自屬於一庫，流水編號在庫及資源命名空間內唯一且不重用。更名或移轉保留穩定 ID，重新評估權限及同 Owner 導覽。封存拒絕來源異動並保留歷史，清理前核對保留義務。標籤、里程碑、引用與定位由來源庫管理。

每位全域 User 跨所有 Repository、Owner 最多一筆有效可配對簽到；歷史未配對紀錄不限制合法新場次。活動、伺服器時間、重送憑據及事件原子提交。簽到與簽退各嘗試一次定位；啟用圍籬時精度範圍須完整落在至少一個已啟用的圍欄內。座標只供有權本人及管理者查閱，禁止寫入公開摘要、事件或外部通知。移轉後新 Owner 只讀自己的打卡紀錄；移回原 Owner 可按當前來源讀權查閱原 Owner 歷史，但不能把舊世代紀錄當作當前可配對簽到。

Participants 由可見活動或 Issue 的作者、指派、留言推導；Discussion 詳情採已記錄的作者與留言者，PR 採作者、留言者與已提交審查者，僅受邀者不計入。依 UID 去重，不持久化名單。Participant、Contributor、Watcher、Star 與未接受邀請皆無法授予協作權。角色變更比對授權版本，在庫內交易重查能力。[生命週期驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/resource-lifecycle.test.ts)

Actions 的手動觸發、重跑與取消須先有核定的 Workflow 與執行權限。現行讀取範圍及後續啟用條件見 [Repository Actions 領域契約](domain/actions/README.md)。

Repository 的 Issue 持有證據關係。固定檔案版次由 [Resource.Information File](../resource/domain/information/file/README.md) 驗證。

[洞察（Pulse）領域契約](domain/pulse/README.md)

**模組決策。** 保留容器治理與各來源資源。將跨庫 Issue 關係分為 Repository 內的具名模組，圖上的不變量與單筆 Issue 的狀態分別裁決；打卡場次與活動統計分開命名。庫內 Actions 與 Wiki 各有實際消費者，跨資源自動化、獨立保管及知識發布仍依候選章程啟動。[模組與交易](model.md#模組裁定)

**能力與事實邊界。** 庫容器設定歸屬與存取範圍，Issue、Discussion、Wiki、File、Label、Milestone 及簽到簽退紀錄各維持自己的身分及狀態。跨庫 Issue 關係以來源／目標及圖版本判定；關閉或移轉單一來源資源按各自交易處理。 [領域模組](../domain-map.md#domain-module-邊界審查) · [本域模型](model.md)

Project 草稿轉正與同 Owner 跨庫後續工作，透過同一來源契約建立目的 Issue。Repository 保存 Issue、庫內編號、來源關閉事件和庫內 Workflow Run。Account 依關閉事實獨立決定成就。本人或組織直接 Owner 明示發起的[跨庫後續工作](model.md#跨庫後續工作)由 Issue 用例保存成功收據。一般委派、事件自動啟動與跨帳戶流程均未開放。[Repository 協作](../../bootstrap/operations/repository/collaboration.server.ts)

Account 擁有群組設定。 [群組綁定契約](../../../docs/design/line/group/interaction.md)

### Issue 內容修訂與來源事件

Issue 作者或當前 Write 角色可在可讀、未封存的來源庫編輯標題及本文；內容版次從 1 起獨立於工作版本及留言版本。相同版次的無變更意圖不產生修訂或事件，過期版次拒絕。實際修訂在共享 UnitOfWork 保存當前內容、不可變前版快照與 IssueEdited 事件及待投遞工作；詳情顯示最近 20 個前版。新提及帳戶先經來源可讀性核對，再交 Repository 收件匣決定通知資格。原建立意圖摘要保留，舊記錄首次實際編輯時取其原有內容，不批次回填。 [用例](application/commands/issue/edit-issue.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/issue-edit-notification.test.ts)

### 資源協作 occurrence

Issue 建立（含跨 Context 共用建立入口）、留言、重開；Discussion 建立、留言／回覆、採納答案；Pull Request 建立、審查請求／提交、留言及合併，在來源交易內保存 [協作事實](domain/repository/collaboration-event.ts) 與待投遞。Issue 既有指派、內容修訂、關閉事實增補獨立協作版次，不改變既有消費者的業務序列。直接命令提交後嘗試有界投遞；外層交易建立的 Issue 由既有待投遞排程恢復。未變更或重送命令不重複建立 occurrence。Repository 收件匣自行決定收件人，不回寫來源狀態。 [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-collaboration-notifications.test.ts)

Repository Insights 的統計圖表使用已授權的既有版本、議題事件、討論、觀測及投遞投影。週／日提交以 UTC 與預設分支可達歷史為準；Pulse 保留本庫各分支新提交及目前可讀合併請求事件的原口徑。Frequency 分列文件新增、修改、移除次數及 Data 文字行數增減。移除量在圖上以負軸表示，資料表顯示非負數量。文字比較超出預算時，該週行數為未知，文件統計仍有效。未觀測區間保留 null；已知零值不視為缺失。流量每日不重複訪客不可跨日加總為唯一訪客。DAG 只顯示本庫真實父提交、Fork 篩選只作用於已獲授權的候選清單。

## 統一治理契約：容器生命週期與意圖

共同目標與驗收依 [統一治理模型](../domain-map.md#統一治理模型)。Repository 負責容器治理轉移，各依賴的業務處置由事實所有者決定。

| 契約         | 實作邊界                                                                                                                                                                                                                                                  | 尚待決策／限制                                                                                                                                                                                            |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RG-05        | 刪除前同一交易檢查來源保留事實；Content 的公告（含撤回）、Resource.Information 的 File、Revision，Finance 的費用、預算、撥付，以及歷史行程與對話日期紀錄均阻止空庫刪除。不刪除來源歷史。Actions Run 即使沒有版本狀態也阻止刪除。                          | 不從既有資料推定清除或更正授權；歷史孤立資料另行對帳，不回填。                                                                                                                                            |
| RG-05、RG-06 | 未配對簽到不阻止封存或移轉。封存維持唯讀，解除封存後同世代、仍具資格的本人可簽退。移轉不改寫簽到、簽退或位置，舊世代指標不再可配對；其他合資格儲存庫或新世代的合法簽到可替換失效指標，保留原紀錄。新場次及收據固定當前歸屬世代；MINI App 命令帶預期世代。 | 即時撤權不變；失去資格不得操作或查閱來源。未配對可保留為歷史，不新增異常結案或補登政策。                                                                                                                  |
| RG-06        | 單一 governanceVersion 保護名稱、描述、地址、封存／解除、移轉及刪除的競爭；不存在欄位時為 0。新正式設定表單固定開啟時的版本；交易仍核對當前資格及來源。授權、可見性、版本內容及歸屬世代各維持其既有獨立規則。                                             | 舊 API 未帶 expectedVersion 仍維持原契約，無法辨識其畫面過期；強制所有呼叫者帶版本需另行相容決策。                                                                                                        |
| RG-07        | 帶 requestId 的建立交易以 Actor + requestId 定位收據，內容摘要固定 Owner 與正規化名稱；收據、名稱保留與容器一起提交。相同意圖及原歸屬且仍有管理權時返回現行 ID／名稱；不同內容、撤權、刪除或移轉（含移回）拒絕。收據在刪除後保留，防止復活。              | 未帶 requestId 時不建立收據，也不追認同一意圖，同名重送若名稱仍被占用則回傳 `conflict`；表單在同一開啟期間以同名重試沿用 ID，不保證跨重新載入。收據不授權、不保存明文姓名或名稱，也不設可導致復活的 TTL。 |
| RG-08        | LINE 簽到簽退以一次共用 UnitOfWork、同一來源資格快照及綁定世代判斷；活動、收據、事件、群組紀錄和回覆工作同筆提交，提交後才投遞。                                                                                                                          | 未核定的補登或更正、已承諾行程／財務案件的封存或移轉續辦規則不由容器自行決定。                                                                                                                            |

### 簽到簽退與重送

簽到簽退收據只對帳已接受意圖，先核當前授權及預期世代，再比較請求指紋；封存不否定已成立結果，僅拒絕新寫入。新收據保存世代與指紋，含動作、目標場次或群組時間及定位；舊收據只有動作／場次證據，僅按舊契約在世代 0 對帳，不推定未知定位。舊移轉收據無目的世代時無法證明目前狀態屬該次結果，安全拒絕對帳；不重新執行。

現行能力是 Check-in / Check-out（簽到簽退），不是出勤管理。簽到及簽退的時間差只是兩筆觀測的間隔，不認定工時、到勤、缺勤、班次、薪資或履約。沒有簽退的紀錄保持未配對，不應阻塞容器治理。封存後不接受新簽到或簽退；已成立收據仍依當前資格及世代對帳。若恢復同世代資格，可按當前圍籬及配對規則簽退。移轉後即使返回原 Owner，舊世代仍不可補配對。每位 User 的唯一 `activeCheckIns/{subject}` 指標負責跨庫並行競爭與當前來源配對；Session 歷史仍歸屬原庫及 Owner。跨庫簽到在同一交易重新核對指標來源資格與世代；有效且未封存的來源阻止其他庫簽到。來源封存、撤權或移轉時，合資格的新場次可替換失效指標，不偽造簽退、不改寫歷史；若尚未被替換，解除封存或恢復同世代資格可恢復配對。其他庫只取得本人 `activeElsewhere` 布林值，不揭露來源 Owner、庫、位置或場次。缺失世代的歷史紀錄沿既有世代 0 語義，不回填。

現行簽到使用全域 `activeCheckIns` 指標，不建立舊庫內 `active` 集合。不得假定目標資料庫為空。若存在舊庫內指標，須先另行確認資料切換與保存義務，不得推定簽退或重建歷史。

### 容器依賴、首次 Push 與空庫刪除

依賴分流：Issue、Discussion、Wiki、有效 Label／Milestone、活動歷史與已使用版本保留；知識條目的固定證據由 Resource.Information 保留；跨庫後續工作已成立的兩端 Issue 由各自來源保留。Project 導覽及 Repository 收件匣訂閱沿既有具名來源操作解除；Content／Conversation 沿既有來源存在性、歸屬世代、權限及政策期限失效，不以刪庫權限清除其事實。Finance 的移轉及歷史預算仍依原來源契約，不由 Repository 更改金額、返還或核銷。上述相依性推論適用合法寫入資料，不保證既有異常孤兒資料完整性。

一般庫、Fork 與 Template 依領域層的 `RepositoryCreation` 計畫，由同一建立入口原子保存容器、名稱保留及版本狀態。只有一般新庫從一個未提交的 `main` 開始，HEAD 為 null，提交數為零。建立收據依 RG-07 處理。Fork 保留來源分支的可達歷史；Template 以選定的預設分支快照建立獨立的 Root Commit。

首次 Push 須有當前寫入資格、庫未封存、目標為 `main`、Expected HEAD 為 null 且內容不是刪除。競爭首推只允許一個 Root Commit。同一有效 Push 意圖重送時回傳原收據。顯式初始化建立空 Root Commit。兩者都更新原分支的 HEAD，保留分支建立者與時間。既有 File／Wiki 不納入初始快照。舊容器與需有實際 HEAD 的操作依[版本模型](model.md#資料版本控制最小-domain-module)處理。

空庫刪除須先通過 RG-05 的保留檢查。未變更且尚無提交的初始 `main` 可隨空庫移除。已有提交時，僅符合[舊版自動初始化條件](domain/repository/version-state.ts)的 `creationOnly` 空根可清除。顯式初始化的空提交仍須保留。

[容器 Adapter](../../infrastructure/persistence/repository/firestore/repository.server.ts) · [簽到簽退 Adapter](../../infrastructure/persistence/repository/firestore/activity.server.ts) · [交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-lifecycle.test.ts) · [活動驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/activity.test.ts) · [正式入口 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/repositories.spec.ts)

### Discussion 分類與公告

Discussion Category 的 announcement 格式依 GitHub 公開政策限制 Repository 目前具 Maintain／Admin 資格（含有效 Owner）的操作者發布，讀者仍依原 Discussion 留言授權互動；公告不採納回答。公告發布版本獨立於討論與留言狀態；具目前來源 Maintain／Admin 資格可修訂及終止撤回（本產品的版次化撤回治理）；普通 Write 仍可管理分類與一般討論。撤回不等同 Discussion 關閉：撤回後詳情、全域清單、通知來源與分類關係停止揭露，保留原始來源記錄與已成立的 Issue。Account 依當前來源世代與發布版本保存個人已讀；Content 的獨立公告仍由 Content 持有，未進行歷史資料遷移。Discussion Query 回傳當前 UI 能力快照，所有寫入仍在來源交易重新驗權。[GitHub 公告格式](https://docs.github.com/en/discussions/managing-discussions-for-your-community/managing-categories-for-discussions) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/discussion/manage-discussions.test.ts)。

### Snapshot inventory 觸發條件

Snapshot inventory 的自動觸發支援 Owner 版本化設定、每日 UTC 03:00 時段及來源 Issue 結案；以現有 Run、來源授權及事件投遞交易實際執行固定 Snapshot。部署與排程頻率仍依既有 Cron 設定；[規則](domain/actions/README.md) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/actions/manual-workflow.test.ts)。

### Milestone 期限提醒

Milestone 的期限提醒引用目前未結且未封存庫的來源日期；Account 管理個人訂閱、送達與已讀，不改寫 Milestone。

### Activity 場次查詢

Activity 的 list 可帶 sessionId，依現行庫讀權及本人身分精確查詢，不受最近 50 筆限制。簽退進度由頁面組合 [Finance](../resource/domain/financial/governance.md#審核與查詢)，Activity 不保存財務狀態。

## 協作收件匣與關注

收件匣以接收者、儲存庫、來源種類及穩定資源識別管理一條 Thread；Issue 沿用原識別，Pull Request 與 Discussion 以各自命名空間隔離。Repository 保留每次指派，透過既有 Event Bus 重試投遞。符合訂閱條件且版本較新的指派將通知串設為未讀、未處理，保留儲存狀態。相同與較舊版本保留既有狀態。

收件匣（Inbox）顯示未處理的通知串。已儲存（Saved）與已處理（Done）分別依各自旗標選取，可同時包含同一通知串。伺服器依接收者、檢視及儲存庫查詢，使用事件時間與 Thread ID 排序並分頁，逐頁以目前來源授權解析明細。搜尋同時比對來源編號、標題和儲存庫名稱，依可選的新舊順序跨頁查詢。儲存庫側欄顯示目前授權可見的未處理通知串總數，與頁碼和搜尋無關。批次操作逐筆授權後在同一交易提交。[設計與歷史合併規則](../../../docs/design/collaboration/notification-threads.md)

操作契約見[讀取收件匣](application/queries/inbox/read-inbox.ts)與[更新個人通知狀態](application/commands/inbox/set-notice-state.ts)。

個人收件匣消費下列 Repository 來源事件。LINE 群組通知另消費 Repository 的 `IssueClosed` 公開事件，由 Account 提供群組綁定、Repository 判定派送資格，再由 LINE 出站 Adapter 投遞。[事件協作](../README.md#具名跨域契約)

Repository Watch 與個別資源訂閱依下節的接收者及來源規則驗收。[Firestore Emulator 測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/notification-inbox.test.ts) · [收件匣與來源導航 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/mini-app-navigation.spec.ts)

### 訂閱與派送

接收者在 Inbox 可切換個別資源訂閱；指派、提及、參與及審查理由建立資源訂閱，僅因 Watch 建立的 Thread 不會自動訂閱該資源。取消資源訂閱會停止接收後續更新，保留已讀、已儲存與已處理狀態。恢復訂閱後只接受自恢復時刻起發生的事件。訂閱狀態異動重查接收者及來源可見性。

Repository Watch 由 收件匣以 UID 與 Repository ID 的唯一組合保存政策及生效時間。Participating 不保存庫級訂閱；All 接收已接通的所有種類；Custom 選擇 Issue、Pull Request、Discussion。舊布林關注維持 Issue 關閉範圍，未經本人變更不擴大。相同政策重送保留起點，政策改變開始新窗口；取消只移除本人庫級訂閱。Watch 只提供本人庫級訂閱政策；歷史活動由 Repository Pulse 呈現，實際通知由個人收件匣呈現。

通知管理提供本人關注的儲存庫與有效的資源訂閱。標為已處理後仍可管理該通知串的訂閱。自訂篩選與預設排序、分組依登入帳戶保存在目前瀏覽器，套用時重新經過來源授權查詢。[通知中心](../../app/features/repository/inbox/notification-center.tsx)

## LINE 群組通知

來源庫或帳戶刪除時，同交易清理關聯。事件重送只產生一次通知，發送與開啟時都重驗來源可見性。

Issue 關閉的群組通知只派給明確綁定、公開且未封存的來源庫；離群、解綁、移轉、封存或改為私有後重查尚未派送的工作。群組成員資格、Star、指派與活動均無法授予資源權或推定 Watch。部署驗收以實際簽章、Channel、Cron 與真實群組送達為證。[派送與測試](../../../docs/development/integrations/line/group-integration.md)

新增通知原因須有具名來源事件、可解析收件者、去重依據與撤權後讀取規則。已接入的指派與關閉依[操作表](ports.md)驗收。

**Project 活動通知（候選）** 待確定來源事件、需行動的收件者、訂閱及通知量政策。Project 提供已提交事件，Repository 收件匣記錄理由、Thread 與派送。按事件與收件者去重，派送前及開啟時逐端重驗來源和關聯 Issue 讀權。入匣與 Project 管理資格不擴張披露。

### 內容提及第一切片

消費 Repository 的 IssueEdited 時，Repository 收件匣針對新提及、非操作者且仍存在、可讀來源的接收者更新同一 Issue Thread；重送不重設旗標。指派版本與內容提及版次分開比較；通知排序時間不倒退。兩種原因皆遵守停收與恢復訂閱的時間界線，並保留儲存狀態。收件匣標示最近來源活動原因，舊資料缺少 reason 時視為 assignment。既有提及與指派消費者保留獨立序列。 [用例](application/event-handlers/inbox/receive-issue-mention.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/issue-edit-notification.test.ts)

### 協作頁面按需重讀

具名查詢持有當前授權及覆蓋範圍。依[視圖規範](../../../docs/design/repository/reactive-views/README.md)，本機命令依受影響來源合併重讀，遠端變更透過重新入頁、前景恢復、重連或手動刷新取得。停留期間不保證自動更新。變更通知文件與長等待 RPC 已退役。身分與權限異動仍由獨立帳戶機制處理，所有讀取必須重新驗權。

[已退役路徑拒絕驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-change-signal.test.ts) · [雙人重讀 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/repository-issues.spec.ts)

### 協作事件與主動入匣

| 來源         | 已接通的事件                           |
| ------------ | -------------------------------------- |
| Issue        | 建立、留言、指派、本文修訂、關閉、重開 |
| Pull Request | 建立、審查請求、審查提交、留言、合併   |
| Discussion   | 建立、留言／回覆、採納答案             |

來源交易提交事件與待投遞工作，不在來源交易內寫入大量通知。Repository 收件匣按直接理由、既有參與、資源訂閱、Watch 分頁收件者；同頁最多 20 個候選，去除操作者及相同來源 occurrence 的重複效果。指派沿用既有指派政策；Issue 修訂提及與指派的既有直接消費者不重複入匣。參與依事件當時的作者、指派、可辨識的既有留言／審查事實，不包含瀏覽與收藏。每頁重驗帳戶、來源讀權與訂閱窗口；PR 需兩端可讀。頁游標及通知效果同筆消費交易提交；中斷從已提交游標恢復。未送達工作由現有排程重試，不回填歷史事件。PR 本文提及尚未接入；Ignore、Release、個人外部推播不在此範圍。 [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-collaboration-notifications.test.ts)

未篩選的收件匣首頁另顯示 [Finance](../resource/domain/financial/governance.md#審核與查詢) 本人最近 10 筆簽退決策，按決策時間排序並顯示目前狀態。此區不建立 Thread，不影響未讀數或 LINE 投遞。

## 文件工項與批次位置

- **MUST** 依明選的非空文字與去重後的標籤建立草稿，每一份副本取得新位置，保留原模板文件與位置組成的識別及本次選定的標籤 ID。
- **MUST NOT** 依文字、順序、金額或單位推定工作、回填歷史或自動建立 Issue。
- **MUST** 建立 Issue 時由已授權且符合 HEAD 的文件解析對齊資料，重送沿用原建立意圖。
- **MUST** 只在來源仍可讀、同庫標籤有效且該 Issue 仍有該指派時對 Project 提供對齊座標。

## 工序建議與關係查詢

- **MUST** AI 原文工序建議只讀取本人明選的同庫當前 HEAD 文字位置。呼叫前和回傳前分別核對讀寫資格、未封存、Owner 世代與來源。外部呼叫在交易之外，禁止自動重試。
- **MUST** AI 原文工序候選只接受工作或混合列中可核對的原文字串。費用、屬性和不確定列允許零工序。辨認費用與單位、數量欄時忽略全半形差異，核對原文和採用時保留原始字串。建議與採用均不建立工作、修改文件或推導先後關係。
- **MUST** 圖與問答只使用當次雙端可讀的明示關係。阻擋來源指向受阻工作，父議題指向子議題。僅雙端明確開啟的阻擋邊計入未解除阻擋。不得以未知狀態推論開啟或完成。

- **MUST** 歷史候選只採同庫同分支、可核對原始模板與來源提交、其他位置已完成的工作。當前位置已開立的同名工序須排除。採用僅修改草稿，與原文摘錄分開標示。
- **MUST** 專案關係投影只在同一授權交易內交付兩端都可讀且實際歸屬相符的關係。檔案證據重新解析固定版次。未確認的開啟狀態不得延伸阻擋路徑。

## 定位與活動的演進範圍

Location 提供庫位置與圍籬設定，Human 判定簽到、簽退、圍籬及配對，Activity 保存結果。原 Repository.Geofence 拆分提案未啟用。單數 Action 仍是候選意圖模型，Actions 保留自動化。[Human](../resource/README.md#spec-第一版操作政策)獨立記錄移動與休息，不推算出勤義務、薪資或給付。見 [階段條件](README.md#plan-定位與活動分期)。

## Content

- Repository.Content 持有公告。Resource.Intangible 持有群聊證據、確認事項與摘要，Repository 提供來源授權；Resource.Information 持有固定檔案版次。
- Resource.Information 持有知識條目；固定檔案版次 （提供證據）→ 知識條目；知識條目 → 保存驗證與發布決定。

[知識條目](#知識條目)

Tools 的協作公告直接使用 Repository Discussion 的公告分類及版本化操作；Content 的獨立發布公告仍保有個人收件匣、來源引用、版次與撤回契約。未核定歷史資料移交，不自動將既有 Content Announcement 轉為 Discussion。
現行子域「受治理的內容資產」，首批承擔獨立文字公告的發布與撤回。來源 Repository 的個人本人或組織直接 Owner 具有發布與撤回資格。具來源完整讀權的 Actor 可讀已發布公告。

個人收件匣集合帳戶目錄與直接授權的來源公告，逐來源重查完整讀權及歸屬世代。Account 依 User、來源及當前版次保存已讀。個人核銷收據由 Resource.Information 固定版次，與 Financial 草稿參照在同一交易提交。

庫內原檔及其固定版本由 Resource.Information 的 [file 模組](../resource/domain/information/file/README.md) 持有，透過來源 Repository 每次重查資格。Wiki、Discussion 與 Account Gist 由各來源持有。群聊公告依對話來源與審核版次驗證。

[模型](model.md) · [Port](ports.md) · [集合清冊](firestore-collections.json) · [職責移交](../responsibility-transfer.md)

[公告集合查詢契約](ports.md#公告集合查詢)。

儲存庫 Owner 明示授權並告知後，有效群組政策中的新 LINE 附件可匯入庫內 File。原始下載與發布前重驗來源及綁定；已提交檔案依 Resource.Information 與儲存庫權限查閱。[啟用方式](../../../docs/development/integrations/line/conversation.md#群組文字與已確認事項)

### 擴展與生效條件

獨立跨用途保管須先確認用途、保管方、來源許可、版次引用、讀者、保存期限、保留承諾及清除權；衍生物回指來源與版次，撤權即停止揭露。新增保存承諾與開始清除須在同一資產邊界競爭。公告的擴展發布角色、審核、置頂及期限另依具名需求核定；不得從現有公告或附件解析權推導一般保管權。

庫內 File 移交後沿用 files、fileRevisions 集合、文件識別、物件路徑、資料形狀、固定引用與下載協定；維持單一寫入實作。跨域消費透過 Resource.Information 具名入口，在適用交易內查核固定版次與來源授權。

### 從檔案衍生工項

詳見 [Resource 權威規則](../resource/domain/information/model.md#從檔案衍生工項)。

### 群聊與證據

核心子域「對話理解與證據把關」由 [Resource.Intangible](../resource/domain/intangible/model.md) 持有。對話模組擁有政策、有效群聊來源與解析、候選、人工決定、已確認事項及完成時間、摘要訂閱與游標。群組作者提供證據，政策管理者核准用途，審核者判定候選，有資格的讀者查閱當前有效來源。[Account](../iam/CONTEXT.md#渠道綁定與交互)提供群組綁定、Bot 在席與資源世代；LINE 與 OpenAI 提供技術接入。[模組](model.md) · [Port](ports.md)

群組訊息治理以對話模組的收集政策及用途授權為準。手動啟用後，對話模組可收集有限的授權文字、產生摘要並以私訊交付。 [群組訊息治理](../../../docs/design/line/group/message-policy.md)

對話模組是現有及舊世代快照的唯一寫入方。開啟自然語言抽取的群聊維護候選、支持來源與審核決定。每次確認重新核對目前的政策、操作者、修訂與支持來源；無法查證的候選不得確認或列入 Tools。Notifications 畫面接入對話模組的人工決策，Tools 合併已確認來源與目的域資源。詳見[一般訊息候選的交易邊界](../../../docs/design/line/conversation/architecture.md#一般訊息的候選與人工決策)。

對話模組以獨立授權處理圖片、短檔與語音。解析後的文字與一般訊息共同支持候選，解析結果僅在來源仍有效時原子提交。[來源交易與保存](../../../docs/design/line/conversation/architecture.md#媒體來源的交易與保存) · [跨來源驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/line-group-notifications.spec.ts)

政策管理者可在同一世代恢復未完成的來源處理。媒體問答需另授權，回答在現行政策與來源版本核對後交付。[對照清單與驗收](../../../docs/design/line/conversation/architecture.md#能力採用邊界)

每個群組政策可授權管理者訂閱每日私訊。對話模組界定可引用的文字窗口，提交時依群組政策時區與目的域當前未結狀態選取摘要項目，派送工作保存定位及請求指紋，詳見[每日摘要與未結提醒](../../../docs/design/line/conversation/architecture.md#每日摘要與未結提醒)。

停用針對查詢回傳的政策世代。新綁定只可接替已失效的舊政策。Tools 與提醒依各筆正式事項的來源決定可見性；其他來源等待處理不影響已確認事項。

撤銷政策時，以政策 ID 唯一記錄操作者、提交時間及結果；來源快照同時刪除。來源的解析失敗依可恢復性個別處理，詳見[操作與驗收](../../../docs/development/integrations/line/conversation.md#診斷與重送)。

每日摘要訂閱僅由收集政策管理者讀取、啟用及取消。變更綁定政策識別與訂閱版本；緊接一次相同變更的重送可成功，其他過時請求保留原狀。[用例](../resource/application/commands/intangible/conversation/prepare-conversation-operation.ts) · [決策驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/conversation/digest-subscription.test.ts)

對話模組的確認成立對話判斷。Repository 的 Issue、Finance 的核銷及知識條目的發布，各由目的端按自己的身分與不變量提交。Notifications 提供審核畫面，技術派送結果由 LINE 交付記錄保存。[Domain Map](../domain-map.md) · [移交映射](../responsibility-transfer.md)

可以開始或繼續收集的範圍為具管理資格、在席已綁定且未封存的組織 Repository。外部附件呼叫沿用原政策及實際來源版本。[收集範圍](../resource/application/queries/intangible/conversation/permits-conversation-policy.ts)

### 對話日期與提醒

僅處理已確認的對話來源。沿用原有 scheduleCalendarEntries 文件鍵及歸屬世代，拒絕讀寫無對話來源的舊資料。行程可待定日期，提醒需要有效日期。取消或完成後禁止改期。獨立行程、獨立提醒及正式時段 API 已移除，歷史資料保留並繼續阻止空庫刪除。

### 知識條目

詳見 [Resource 權威規則](../resource/domain/information/model.md#知識條目)。
