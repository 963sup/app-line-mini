# Content

Content 管理公告、固定檔案版次、群聊證據和[知識條目](#知識條目)。固定檔案提供證據，知識條目保存驗證與發布決定。

Tools 的協作公告直接使用 Repository Discussion 的公告分類及版本化操作；Content 的獨立發布公告仍保有個人收件匣、來源引用、版次與撤回契約。未核定歷史資料移交，不自動將既有 Content Announcement 轉為 Discussion。
現行子域「受治理的內容資產」，首批承擔獨立文字公告的發布與撤回。來源 Repository 的個人本人或組織直接 Owner 具有發布與撤回資格。具來源完整讀權的 Actor 可讀已發布公告。

個人收件匣集合帳戶目錄與直接授權的來源公告，逐來源重查完整讀權及歸屬世代。Account 依 User、來源及當前版次保存已讀。個人核銷收據由 Content 固定版次，與 Finance 草稿參照在同一交易提交。

庫內原檔及其固定版本由 Content 的 [file 模組](domain/file/README.md) 持有，透過來源 Repository 每次重查資格。Wiki、Discussion 與 Account Gist 由各來源持有。群聊公告依對話來源與審核版次驗證。

[模型](model.md) · [Port](ports.md) · [集合清冊](firestore-collections.json) · [職責移交](../responsibility-transfer.md)

公告集合查詢 `feed` 接受至多 30 筆明確公告引用，在同一快照依來源完整讀權及歸屬世代讀取個人庫與組織庫。Content 保留首次引用順序並去重；撤回後停止披露。

儲存庫 Owner 明示授權並告知後，有效群組政策中的新 LINE 附件可匯入庫內 File。原始下載與發布前重驗來源及綁定；已提交檔案依 Content 與儲存庫權限查閱。[啟用方式](../../../docs/development/line-conversation.md#群組文字與已確認事項)

## 擴展與生效條件

獨立跨用途保管須先確認用途、保管方、來源許可、版次引用、讀者、保存期限、保留承諾及清除權；衍生物回指來源與版次，撤權即停止揭露。新增保存承諾與開始清除須在同一資產邊界競爭。公告的擴展發布角色、審核、置頂及期限另依具名需求核定；不得從現有公告或附件解析權推導一般保管權。

庫內 File 移交後沿用 files、fileRevisions 集合、文件識別、物件路徑、資料形狀、固定引用與下載協定；維持單一寫入實作。跨域消費透過 Content 具名入口，在適用交易內查核固定版次與來源授權。

## 從檔案衍生工項

Content 依序提供 Files、Documents，儲存庫首頁仍為 Documents。Files 存放使用者上傳的檔案及獨立版次。使用者直接在清單勾選最新版或展開版本歷史勾選舊版。依勾選順序提取，選取狀態限於當前分支與頁面，不修改來源。每次選取同一儲存庫內一至三個 PDF 固定版次，同一檔案的同一版次不可重複。更換來源即清除預覽。

具寫入資格者明確啟動提取後，系統驗證全部來源，逐份送交 OpenAI，僅保留原文工項、單位及數量，缺值留空，不推測或合併同名項目。失敗不自動重試或提交。可修改、刪減預覽。確認才在所選分支以既有 Push 建立一份新區塊文件，每組以固定檔案 ResourceRef 起始，每個工項一個文字區塊。分支更新時拒絕覆蓋，重跑不修改已寫入的文件。無背景排程、Actions 或新增業務物件。

確認後在 Documents 編輯工項即可連結或解除同庫 Issue。工項身分沿用文件的區塊 ID，名稱、數量、順序與價格都不參與識別。引用由 Repository 隨分支提交保存，詳見[工項與 Issue 追溯](../repository/model.md#工項與-issue-追溯)。辨識不建立 Issue，也不代替使用者確認。

## 群聊與證據

核心子域「對話理解與證據把關」。對話模組擁有政策、有效群聊來源與解析、候選、人工決定、已確認事項及完成時間、摘要訂閱與游標。群組作者提供證據，政策管理者核准用途，審核者判定候選，有資格的讀者查閱當前有效來源。[Account](../account/CONTEXT.md#渠道綁定與交互)提供群組綁定、Bot 在席與資源世代；LINE 與 OpenAI 提供技術接入。[模組](model.md) · [Port](ports.md)

群組訊息治理以對話模組的收集政策及用途授權為準。手動啟用後，對話模組可收集有限的授權文字、產生摘要並以私訊交付。 [群組訊息治理](../../../docs/design/line-group-message-policy.md)

對話模組是現有及舊世代快照的唯一寫入方。開啟自然語言抽取的群聊維護候選、支持來源與審核決定。每次確認重新核對目前的政策、操作者、修訂與支持來源；無法查證的候選不得確認或列入 Tools。Notifications 畫面接入對話模組的人工決策，Tools 合併已確認來源與目的域資源。詳見[一般訊息候選的交易邊界](../../../docs/design/line-conversation-architecture.md#一般訊息的候選與人工決策)。

對話模組以獨立授權處理圖片、短檔與語音。解析後的文字與一般訊息共同支持候選，解析結果僅在來源仍有效時原子提交。[來源交易與保存](../../../docs/design/line-conversation-architecture.md#媒體來源的交易與保存) · [跨來源驗收](../../../tests/e2e/line-group-notifications.spec.ts)

政策管理者可在同一世代恢復未完成的來源處理。媒體問答需另授權，回答在現行政策與來源版本核對後交付。[對照清單與驗收](../../../docs/design/groupscribe-capability-extraction.md)

每個群組政策可授權管理者訂閱每日私訊。對話模組界定可引用的文字窗口，提交時依群組政策時區與目的域當前未結狀態選取摘要項目，派送工作保存定位及請求指紋，詳見[每日摘要與未結提醒](../../../docs/design/line-conversation-architecture.md#每日摘要與未結提醒)。

停用針對查詢回傳的政策世代。新綁定只可接替已失效的舊政策。Tools 與提醒依各筆正式事項的來源決定可見性；其他來源等待處理不影響已確認事項。

撤銷政策時，以政策 ID 唯一記錄操作者、提交時間及結果；來源快照同時刪除。來源的解析失敗依可恢復性個別處理，詳見[操作與驗收](../../../docs/development/line-conversation.md#診斷與重送)。

每日摘要訂閱僅由收集政策管理者讀取、啟用及取消。變更綁定政策識別與訂閱版本；緊接一次相同變更的重送可成功，其他過時請求保留原狀。[用例](application/commands/conversation/prepare-conversation-operation.ts) · [決策驗收](tests/domain/conversation/digest-subscription.test.ts)

對話模組的確認成立對話判斷。Repository 的 Issue、Finance 的核銷及知識條目的發布，各由目的端按自己的身分與不變量提交。Notifications 提供審核畫面，技術派送結果由 LINE 交付記錄保存。[Domain Map](../domain-map.md) · [移交映射](../responsibility-transfer.md)

可以開始或繼續收集的範圍為具管理資格、在席已綁定且未封存的組織 Repository。外部附件呼叫沿用原政策及實際來源版本。[收集範圍](application/queries/conversation/permits-conversation-policy.ts)

## 對話日期與提醒

僅處理已確認的對話來源。沿用原有 scheduleCalendarEntries 文件鍵及歸屬世代，拒絕讀寫無對話來源的舊資料。行程可待定日期，提醒需要有效日期。取消或完成後禁止改期。獨立行程、獨立提醒及正式時段 API 已移除，歷史資料保留並繼續阻止空庫刪除。

## 知識條目

Content 的 [knowledge-entry](model.md#knowledge-entry) 模組管理有固定證據的知識主張。來源 Repository 的個人本人或組織直接 Owner 可撰寫、明示驗證、發布及撤回。草稿與已驗證但未發布的條目僅 Owner 可讀。發布後仍須具備來源完整讀權，且同庫的固定檔案版次有效。撤回或證據失效後停止披露。

檔案、群聊摘要、Wiki 修訂和 AI 建議各自保留原有生命週期，均不能代替驗證決定。擴展主張類型、審閱職務、受眾、驗證效期、分類、更正、留存或發布通知，須先核定具名用例。[操作契約](ports.md#知識條目) · [候選設計](knowledge-entry-design.md)
