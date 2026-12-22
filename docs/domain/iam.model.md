# 身分、資格與邀請 · 領域模型

依已驗證身分辨認主體。登入不代表可存取組織或儲存庫。邀請核銷與來源變更共同提交。

[模組清冊](README.md) · [領域模型](iam.model.md) · [不變量](iam.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

<a id="scope"></a>

## 責任與邊界

### 使命與責任邊界

讓來源操作能辨認可信主體及當前資格。帳戶管理者維護名冊，受邀者決定是否接受。

- **自主決策**　Organization 持有名冊。IAM 核對主體、綁定、邀請與有效資格。
- **協作邊界**　提供主體、關係及有效世代。來源仍須判定作業、資源狀態與操作權。

### 業務情境與驗收依據

IAM 使用 [Organization](organization.model.md#scope) 的版本與世代。個人發表由 [Gist](gist.model.md#scope) 決策。下文 Account 名冊與名稱屬上游事實。

Repository 持有單庫角色指派。Access 以來源授權和 Account 名冊判定有效資格，來源用例在交易內重驗操作與狀態。詳見[帳戶](#scope-10)、[關係](#model-14)及[責任邊界](#scope-6)。

成員與角色的有效性由 IAM 根據來源事實判斷。[企業有效組織資格](#model-3)由 IAM 彙整，與企業帳戶切換、直接 Owner 和單庫角色分開判定。私人帳號摘要限 Session 本人。已登入者可讀取其他使用者的公開 Profile 摘要。匿名容器讀取另由來源用例驗證所有者已公開的投影。

參見[通用語言](#language)與[帳號讀取契約](../../src/contexts/governance/application/organization-read-account.query.ts)。

[資格異動用例](../../src/contexts/governance/application/organization-change-owner-eligibility.command.ts)將具名意圖與預期版本交給 Account。Account 在同一帳戶維持最後一位有效 Owner。

成員清單由 IAM 套用管理權並投影成員與團隊摘要。IAM 組裝接入 Account 提供的已版本化資料，查詢與異動共用同一資料來源。[成員查詢](../../src/contexts/governance/application/organization-read-members.query.ts)

具名摘要讀權只涵蓋單庫摘要，不授予 Read 角色或成員資格。企業 Administrators 首版只列同時在企業直接名冊且具直接 Owner 指派者。[角色推導](../../src/contexts/governance/domain/iam-authorization-permission.policy.ts)與[讀權決策](../../src/contexts/collaboration/domain/repository-access.policy.ts)

IAM 持有 accessInvitations 與歷次重發紀錄。已驗證 Principal 可查本人收件匣或可治理範圍。邀請七日內可接受，接受、撤銷、重送均比對 attempt，重發保留前次紀錄。

- 邀請方式 （指定收件人）→ 站內 UID 收件匣；站內 UID 收件匣 （接受成員邀請）→ 單一帳戶成員資格；站內 UID 收件匣 （接受單庫具名邀請）→ 邀請有指定角色？。
- 邀請有指定角色？ （有）→ Repository 依邀請保存的角色寫入個人直接角色；邀請有指定角色？ （無）→ Repository 僅新增該庫具名摘要讀者；邀請方式 （儲存庫管理者建立）→ 七日單次分享連結。
- 七日單次分享連結 （持有人登入並主動接受）→ Repository 僅新增該庫具名摘要讀者。

單次連結只存憑證摘要，預覽不寫入。接受時同交易重驗受邀者、發起人現行資格、資源歸屬、移轉代次及期限，再經資料所有者契約寫入授權。連結核銷與新增直接讀者共同提交。

Outside Collaborator 至少在該組織一庫有有效個人直接角色，且無有效組織成員資格（含連結企業團隊）。僅摘要讀權不列入。[伺服器入口](../../src/contexts/governance/adapters/inbound/functions/iam/invitation/read-invitations.functions.ts) · [邀請用例](../../src/contexts/governance/application/iam-access-invitation.command.ts) ·

### 成員資格、直接授權與有效權限

撤銷 Owner 或移除成員均移除直接 Owner 身分。具名邀請的到期狀態、Repository 可讀性及成員資格由各自模型判定。[Account 名冊規則](../../src/contexts/governance/domain/organization-ownership.policy.ts) · [交易與驗收](iam.invariants.md#ports)

單庫具名邀請可指定協作角色。個人庫接受 write，組織庫接受本平台目前的 Read、Triage、Write、Maintain、Admin。GitHub 的 Moderate 另有內容管理權限，採納時須先列出適用操作及其授權規則。[GitHub 組織庫角色](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/repository-roles-for-an-organization)

<a id="scope-4"></a>

### 資源操作能力

以已驗證 Principal、資源與 Scope 決定有效權限，無有效依據即拒絕。成員資格與直接／團隊角色分開，角色指派只能授予符合範圍的 User 或 Team。組織團隊的個人成員也須具有組織資格；基礎權限、繼承、直接指派與政策限制共同決定操作資格。Follow、網址中的帳戶或視圖切換均無授權效果。

Repository 的 Read、Triage、Write、Maintain、Admin 按命令判定。拆解至少 Triage，移轉查兩端；Project 的逐專案 Read、Write、Admin 為目標設計；現行操作依專案及來源容器資格授權。Project Write 不能代為改寫 Issue；履約驗收另查明確能力。收錄項目的清單、計數、搜尋、通知、匯出及快取均服從兩端當下讀權。企業或組織授權的 Scope 經 Account 當前歸屬解析。

**模組決策。** IAM 保留資格異動與邀請核銷的用例及交易責任；純授權評估與關係模型由 [Relationship](#model) 提供。`domain/relationship/invitation` 中的實體以「存取邀請」命名，實際授權寫入由來源所有者承接。[模型](#model-6)

**能力與事實邊界。** 以來源授權事實判定某個 Actor 對已解析 Resource 的 Action 資格。邀請生命週期由 IAM 持有；名冊、直接 Owner 與庫角色分別由 Account 與 Repository 提供及寫入。 [領域模組](../../src/contexts/domain-map.md#domain-module-邊界審查) · [本域模型](#model)

### 平台審核資格（候選，未啟用）

[企業認證試點](../design/platform/review.md)擬由 IAM 按已驗證 UID、審核類別、範圍與具名 Action 評估有效委派。平台營運方尚須核定首批委派權威、授予與撤回程序、有效期、利益衝突及無合格審核人時的處置。資格來源未確定前不開放任何人。企業 Owner、群組成員、通知收件人或其他領域的審核人均不自動取得資格。案件來源負責當前案件限制與提交時重驗。

<a id="scope-6"></a>

### 權限判定與來源分工

[Organization](organization.model.md#model) 管理名稱、名冊、直接 Owner 與團隊。IAM 根據可信主體、當前世代及具名動作計算資格。名冊與直接 Owner 必須有交集，繼承權限不能補足最後一位直接 Owner。

外部驗證與傳輸由整合層處理。帳戶名稱及 LINE 識別碼不能取代內部資源 ID。儲存庫、專案及資源各自重讀來源狀態與授權，分開判定目錄、摘要、全文和寫入。缺少證據即拒絕。

<a id="scope-10"></a>

### 跨模組帳戶情境

Account → LINE 身分與平台 UID 的對應；Account → 組織成員、直接 Owner 與 Team；LINE 身分與平台 UID 的對應 → IAM 評估資格；組織成員、直接 Owner 與 Team → IAM 評估資格；IAM 評估資格 → 涉及資源的操作另交來源用例。

支援子域「帳戶與組織治理」。以帳戶、個人檔案與組織名冊回答「這是誰、屬於哪個帳戶」。Account 保存身分對應及組織事實。IAM 評估資格，Repository／Project 各自保存資源歸屬。 [模型](#model) · [操作與驗收](iam.invariants.md#ports) · [子域與跨域關係](../../src/contexts/domain-map.md)

使用者以平台 Session 讀取帳號摘要；Account 先取得 IAM 決策，再讀既有使用者紀錄。

[資源目錄](../../src/contexts/governance/application/iam-list-directory-page.query.ts)依本人、組織成員資格與來源回傳的直接授權決定候選 Owner，維護跨 Owner 的續頁位置及讀取預算。指定 Owner 時只查該範圍。目錄不授予資源讀權，Repository 與 Project 每次查詢都自行驗權。公開儲存庫瀏覽直接由 Repository 提供。

[搜尋](../../src/contexts/governance/application/organization-search-directory.query.ts)選取候選 Owner，合併各來源授權命中並限制每個資源類別的結果數。Bootstrap 注入來源查詢，App 負責呈現排序。詳見[全域資源規格](../design/collaboration/global-resource-views.md)。

參見[通用語言](#language)與[帳號讀取契約](../../src/contexts/governance/application/organization-read-account.query.ts)。

[Relationship Owner 領域規則](../../src/contexts/governance/domain/organization-ownership.policy.ts) 定義同帳戶的成員資格與直接指派如何共同維持最後一位 Owner。

Enterprise 與 Organization 更新時保留穩定帳戶 ID。刪除由有效 Owner 以當前版本執行，仍有專案、儲存庫或旗下組織時回報衝突。團隊更名維持原歸屬，仍有子團隊或組織連結時拒絕刪除。

[Username](../../src/contexts/governance/domain/organization-account-addressing.aggregate.ts) 的唯一權威是 Account。個人只能管理本人名稱，組織由仍在名冊內的直接 Owner 管理。兩者競爭同一個平台名稱。每次占名、改名與重送在同一交易重查資格。LINE 私聊新註冊時一併占名。既有與推薦帳戶可從個人檔案補填或改名，組織 Owner 可從一般設定管理。未設定名稱不影響登入及既有資源識別。公開網址依登入者與目標的即時查閱資格解析，與改名授權分開。

[公開 Profile](../../src/contexts/engagement/application/social-read-public-profile.query.ts) 向已登入的使用者提供可定位的 User ID、顯示名稱，以及本人填寫的 Bio、公司、地點與公開頭像網址。Follow 由 Social 持有有方向的關係，寫入僅限 Session 本人；私人帳戶與來源資源沿用各自授權。

[本人 Profile HTTP 入口](../../src/contexts/governance/adapters/inbound/http/iam/profile/user-profile.http.server.ts) 驗證更名與刪除輸入並解析 Session。[Profile dispatcher](../../src/contexts/engagement/application/social-change-user-profile.command.ts)依已驗證的 UID 更新個人檔案；明確確認的刪除委派給 [IAM](../../src/contexts/governance/application/iam-delete-firebase-identity.command.ts)，Social、Gist、Channel 各自準備所屬資料的清理，並由同一交易提交。

企業治理目錄依管理者對企業的當前資格列出實際所屬組織，並區分能否進入及管理個別組織。個人切換器仍以本人 memberships 為來源。企業 Team 的組織指派和解除重用雙方治理資格及版本檢查。團隊網址以組織 ID 和組織內的團隊 UUID 定位可見 Members、Repositories、Child teams、Settings。[治理查詢](../../src/bootstrap/dependencies/account/firestore/account-governance.server.ts) · [帳戶頁](../../src/interfaces/app/pages/iam/account/iam-owner-account.page.tsx)

組織 Owner 可將團隊移至同組織的另一個父團隊或解除父團隊。命令檢查祖先鏈，拒絕自我、後代及不存在的父團隊，並以組織版本保護並行變更。Child teams 由同一份 parentTeamId 推導。組織 People 的 Organization permissions 與 Enterprise permissions 入口沿用各名冊的授權。[團隊命令](../../src/contexts/governance/application/organization-manage-teams.command.ts)

#### 所有權、團隊與追蹤

團隊父子關係限同組織、雙方 Visible 且無環，解除父團隊後保留團隊自身與成員；追蹤雙方須為不同使用者。[領域實作](../../src/contexts/governance/domain/organization-structure-hierarchy.policy.ts) · [相關構件](../../src/contexts/engagement/domain/social-follow.entity.ts) · [交易與驗收](iam.invariants.md#ports)

所有權管理入口的 `inspect` 讀取帳戶版本、成員與直接 Owner，沿用有效 Owner 檢查。讀取與異動共用 HTTP 路徑，異動命令只承接寫入。[請求分派](../../src/bootstrap/operations/account/ownership/account-manage-owners.server.ts)

個人頁面的追蹤設定使用 POST RPC；驗證 Session 主體後由 Account 的用例判斷自我追蹤與目標可見性。 [Operation 入口與行為驗收](../development/operations.md#傳輸入口與意圖的雙向對照)

Account 保存組織成員、直接 Owner、團隊成員及團隊世代。IAM 在 Repository 授權交易中讀取同一份 Account 快照。撤銷成員會終止其組織基礎及團隊來源，仍有效的單庫直接授權可獨立成立。

Profile 狀態由本人設定或清除，可含表情、80 字元訊息及 Busy 標記。[狀態政策](../../src/contexts/engagement/domain/social-profile-status.vo.ts)只允許沿用仍有效的期限，到期後停止呈現。可見範圍預設為已登入的個人檔案查閱者。若限定組織，除了本人之外，只有與設定者仍同屬該組織的查閱者可查看。Busy 標記呈現在個人檔案。[狀態入口](../../src/contexts/governance/adapters/inbound/http/iam/profile/user-profile.http.server.ts)

Sponsors 管理本人與有效 Owner 所屬 Organization 的外部贊助連結。可刊登、下架及收藏連結，下架後從目錄及可見收藏移除。付款由外部網站處理。[入口](../../src/contexts/engagement/adapters/inbound/functions/iam/sponsors/sponsors.functions.ts)

LINE 入口的 Token 依各 Channel 驗證。相同 Provider 的已驗證使用者沿用原 Login 綁定的 Firebase UID；身分綁定衝突時停止登入與註冊，交由核實。

Gist 是 User 的文字片段，刪除帳戶時一併清理。可由擁有者查閱及編輯，其他查閱者只看到公開項目。每帳戶最多 30 筆；編輯與刪除須符合目前版本，容量與版本在同一筆交易核對。[正式入口](../../src/contexts/collaboration/adapters/inbound/functions/iam/gists/gists.functions.ts)

個人檔案可分享 LINE 推薦連結。新使用者確認建帳時，交易僅在推薦人個人帳戶仍存在時記錄 referredBy；既有帳戶沿用首次歸屬。

Account 的帳戶種類為 User、Enterprise、Organization，分別由 `user`、`enterprise`、`organization` Domain Model 表達；Enterprise 與 Organization 共享 `ownership`、`team` 規則，但各有獨立治理根及版本。Account 不是通用寫入聚合。Organization 可獨立或隸屬一個 Enterprise；Team 的所有者是 Enterprise 或 Organization。父子團隊同組織且無環，加入組織保留企業團隊原歸屬。User 與 Organization 各自擁有 Repository 或 Project。移除前檢查依賴並交接，並行治理始終保留有效 Owner。

移除 Profile 時同交易登記以 UID 識別的 Auth 清理，拒絕舊憑證，由排程接續失敗工作。Account 按首次完成 Issue 的事件操作者授予成就，保留首次日期。公開與私人摘要的讀者資格由 [IAM 政策](#scope)判定。

新增登入渠道前須核定外部識別與現有 UID 的對應及衝突處理。新增帳戶類型前須定義歸屬、有效 Owner 與移除依賴；既有名冊及資格用例仍依[模型](#model)驗證。

**模組決策。** User、Enterprise、Organization 分別建模。每個治理帳戶以自己的名冊版本管理 Owner 與 Team；只有 Organization 持有企業歸附、Team Link 及庫基礎權限事實。個人資料、身分綁定和個人資源各自有寫入範圍；在 Account 內補列「贊助頁」的刊登與收藏政策，沿用既有公開操作。[模組裁定](#model-9)

**能力與事實邊界。** 登入身分、帳戶與名冊提供可追溯的治理事實。Owner 指派、企業歸附、團隊階層依帳戶版本寫入。IAM 可提供資格政策，簽到、合約、專案的狀態由各自的來源用例裁定。 [領域模組](../../src/contexts/domain-map.md#domain-module-邊界審查)

企業歸附變更保存獨立 `enterpriseAffiliationVersion`（沿用該次帳戶版本），供 Points 委派在退出及重新歸附後判定失效。既有缺少世代的當前歸附以 0 解讀，不回填；一般名冊或 Team 異動不推進歸附世代。

#### 身分映射的生效條件

主綁定以經渠道驗證的 LINE Subject 解析唯一平台 UID；替代入口僅佐證同一主綁定。主綁定缺失而替代綁定已存在，或兩端指向不同 UID，均拒絕交換及註冊；不得以名稱或組織關係推定同一人。未登記者依現行註冊用例原子建立主綁定與使用者。新增渠道須驗證重登、跨入口一致、衝突無副作用及撤權後不能取得原資格。

本人可透過 `account.profile.setInterfaceLocale` 保存私有介面語言偏好（`zh-TW`／`en`）。Session 驗證本人後回傳此欄位；公開 Profile 不揭露。缺少偏好時保留裝置／LINE 語言解析，不推測或回填。更新與刪除均使用同一 users 文件，拒絕過期主體或不存在帳戶。

#### 企業認證申請（P0 選定 B，未啟用）

[平台審核設計](../design/platform/review.md)已選定既有 Enterprise 送交特定版本的企業資料供平台核對。Account 擬持有申請、修訂、決策歷程與認證結果。核准僅表示該版本通過指定標準。現行建立企業、組織歸附、Owner、公開可見性、贊助頁與其他能力維持原契約。不得由此提案推定已取得權利。

啟用前待產品負責人核定審核目的、申請與代理資格、證明欄位及可接受標準、異動與刪除時的失效政策、撤銷及申訴、保存與清除期限、結果受眾。若改採建立前審核，另行裁定既有建立入口、初始組織與名冊的原子交接及相容性。

**P0.4 台灣首發。** [第 02–04 項決策](../design/platform/review.md#p04-台灣首發市場)區分公司登記資料、公司對本案的授權與自然人的法定代表身分。現有合成核准不證明後兩者。試點擬限本國公司總公司，待核定公司範圍、查核標準、可信授權途徑與最小證據。未驗證授權的案件不得推導代表資格。

**LINE 人工審核試用。** [合成旅程](../design/platform/review.md#先試-line-人工審核)沿用企業核對轉移。YES 僅核對該版，NO 明示企業名稱不符，重送使用新案。尚未授予正式審核權或啟用真實開通。

**開發頻道試點。** [申請與核對](../../src/contexts/governance/application/organization-review-trial.command.ts)僅適用於明確配置的一對測試帳號和固定合成企業。YES 即通過，NO 表示名稱不符。雙方可重讀當前結果。此配置不建立正式 Owner 或 IAM 委派。真實收件仍待上列核定。

<a id="scope-14"></a>

#### 渠道綁定與交互

支援子域「業務交互治理」。Channel 擁有渠道綁定、能力窗口、群聊證據與審核。Workforce 維護打卡收據與場次，Notification 裁決通知與摘要。 [模型](#model) · [操作與驗收](iam.invariants.md#ports) · [子域與跨域關係](../../src/contexts/domain-map.md)

Account 管理外部介面與穩定資源識別之間的綁定。現行 LINE 群組可對 User、Enterprise、Organization、Team、Project、Repository 綁定；已交付的簽到簽退及 Issue 關閉通知能力僅適用符合政策的 Repository。簽到簽退能力識別為 `check-in-out`，只表示渠道可提出簽到簽退意圖，不認定出勤或工時。依本次核定的空資料庫前提直接替換舊能力鍵，不設相容別名、雙寫或資料遷移；其他環境若仍有舊綁定，須先經授權確認切換及外部消費者相容性。

[設定 HTTP 入口](../../src/interfaces/routes/api/line/group-notifications/route.ts) 解析資源並以已驗證的操作者執行群組綁定設定。[LINE Webhook](../../src/interfaces/webhooks/line/route.ts) 驗簽後辨識命令，依群組、能力、事件時間及來源授權解析唯一目標，再與 MINI App 共用 Repository 活動寫入。

Repository 通知設定的既有 POST 格式與具名資源設定共用群組綁定交易。前者只管理組織 Repository 的在席、有效且已啟用 Issue 關閉通知的綁定。[設定用例](../../src/contexts/communication/application/channel-manage-line-group.command.ts)

LINE 1:1 Chat 的帳戶連結仍由 Account 流程處理。Rich Menu、Quick Reply 及 Flex 是訊息介面，URI 動作可進入 MINI App，postback 由已驗簽的 Webhook 接收。各介面新增業務入口時應沿用來源 Operation，並以來源操作的契約定義意圖。

群組查核憑據限原帳戶於捕捉後十分鐘內使用一次。群組能力須同時具有有效綁定、啟用狀態及來源當下授權。群組命令的來源異動、交互結果與待回覆工作原子提交。對話模組每次政策提交、查閱或派送前消費現行綁定、在席及資源世代。群組設定面板使用 Repository 的打卡資格與 Repository 的派送資格計算可用能力。[對話治理](repository.model.md#scope-44)

六種資源共用綁定生命週期。來源管理資格須於操作時重讀。

<a id="scope-15"></a>

#### 個人提醒與公告已讀

個人公告已讀依接收者及公告來源世代保存版次。讀取與標記前由 Repository 的獨立公告或 Discussion 公告來源和 IAM 檢查公告仍有效且具有完整讀權。Discussion 公告與 Content 公告採不同 receipt 命名空間；修訂及移轉使先前 receipt 不適用，撤回拒絕查閱與標記。

來源期限提醒是個人訂閱；具目前讀權的使用者由 Milestone 或 Project Date Field 訂閱，既有每日 Cron 觸發 Account 依 UTC 曆日評估具名來源，實際送達為應用內 receipt。相同日期重送保留已讀，改期隱藏舊 receipt，來源結案、移除、撤權或世代變更停止派送。每位接收者最多 100 個啟用訂閱；每次 Cron 處理最多 100 筆到期檢查，超額留待下次執行。此能力不聲稱 LINE 推播或分鐘精準排程。

<a id="scope-16"></a>

#### 平台審核通知（候選，未啟用）

[審核通知旅程](../design/platform/review.md)若啟用，須依 Account 已接受的具名事件，判斷個人收件資格、去重與派送。案件清單及進度仍由 Account 提供。站內可見與 LINE 一對一推播各自判定，不繼承群組通知資格。啟用前須核定事件與受眾、通知偏好、可揭露摘要、撤權或改綁處置、失敗重試上限與人工接手。真實渠道收送需另驗。

### Relationship · 章程

Relationship 是 IAM 內的純關係模型，由本域各用例及經登記的 Repository 消費者共用。它統一業務詞彙、關係型別及確定性規則，不另建關係資料庫或可泛化授權的 Graph。

Account 保持成員名冊、直接 Owner、Team、企業歸附及連結的唯一寫入權威；IAM 保持邀請的持久化、具名意圖及核銷交易；Repository 保持庫的角色指派、Issue 指派、關係圖版本、協作事件及來源讀寫資格。各來源的操作及既有識別不變。

[唯一關係總覽圖](#cases-1)；全庫直接依賴以[架構與驗收](../development/architecture.md#context-內部構件與跨域協作)為準。

[Preference](preference.model.md#scope) decides the supported language and expected subject. IAM retains authenticated transport and session projection.

<a id="language"></a>

## 業務用語

### 核心詞義與易混淆概念

| 詞彙                | 適用語意                               |
| ------------------- | -------------------------------------- |
| Identity 身分       | 識別持續存在的主體，不以可變名稱比對。 |
| Principal 主體      | 本次請求代表誰。                       |
| Membership 成員關係 | 具有作用域及有效期的隸屬事實。         |
| Grant 授予          | 具來源與範圍的權限依據。               |
| Eligibility 資格    | 指定主體、操作、資源與時點的判定結果。 |

### 用語對照與操作語境

發出邀請 → Attempt 識別單次發行；發出邀請 → ownerGeneration 綁定發出時資源歸屬世代；撤銷邀請 → 邀請狀態；移除成員 → 成員資格；取消單庫直接角色 → 單庫指派。

有效角色取當前合法來源的最高值。

Principal：以已驗證的 Firebase UID 識別的操作者。私人帳號讀取權要求主體與目標相同。公開 Profile 摘要要求有效的登入主體。治理帳戶的有效 Owner 須同時在該帳戶的直接成員名冊與直接 Owner 指派名單內。

成員資格、直接授權與有效權限的實作語意及來源規則見[Account 名冊](#language)與[有效 Owner 判定](../../src/contexts/governance/domain/organization-ownership.policy.ts)與[章程](#scope)。

Repository Role 的有效值為 read、triage、write、maintain、admin。授權決策回傳有效來源及最高角色。具名摘要讀權（Summary Access）只允許查看指定儲存庫的摘要，與個人直接角色分開授予及撤回。Invitee 指指定 UID 有仍待接受且未到期的邀請。

**資格異動**是對名冊提出的命令；**授權決策**是在特定時點對某動作的評估；**邀請核銷**在確認可新增來源資格後完成一次發行。核銷與授權寫入在同一交易完成。帳戶邀請由 Account 寫入成員資格。儲存庫邀請由 Repository 依該次邀請內容寫入具名摘要讀權或個人直接角色。

**Team Membership（團隊成員資格）**是指定帳戶在籍成員在該帳戶 Team 的指派。IAM 判定可授予或撤除資格，Account 持有 Team 與成員紀錄；庫 Team Grant 還需符合 Repository 的團隊世代。

### Account 通用語言

LINE subject （連同已驗證 Provider 與 Channel 語境解析）→ 平台 UID 識別已登記使用者；選取帳戶 → 更改導覽範圍；移轉 Owner → 修改帳戶直接指派；Gist → revision 定位可修改內容版次；Gist → 公開受眾限已登入者。

**Account（帳戶）**：User、Enterprise、Organization 的來源模型聯合，不是單一聚合。**GovernedAccount（治理帳戶）**：Enterprise 或 Organization，各有自己的名冊、直接 Owner 及版本。

**Username（公開帳號名稱）** 是平台唯一、可改的定位名稱。User 與 Organization 共用同一範圍，與顯示名稱、LINE 身分及穩定 ID 分開。**歷史名稱** 持續指向同一穩定目標，原目標可改回，其他目標不得接手。

**User（使用者）**：以平台 UID 識別的自然人，有個人資料及身分生命週期，不具有組織名冊。**Enterprise（企業）**：獨立治理根；旗下組織由組織端歸附推導。**Organization（組織）**：獨立治理根，可選擇歸附一個 Enterprise。**Account Directory Entry**：經授權的帳戶目錄投影，不是可寫入的領域根。

平台帳號：以平台使用者 ID 識別。私人摘要包含 ID 與建立時間。公開 Profile 是登入者可見的 ID 與顯示名稱；Follow 由追蹤者與被追蹤者的有向配對唯一識別。

帳戶選擇：Mini App 導覽選定的 User、Enterprise 或 Organization 帳戶。Team 選擇須符合該帳戶的可進入範圍。資源的 Owner 由 Repository 或 Project 的來源事實決定。

所有權、團隊與追蹤的實作語意及來源規則見[業務模組](../../src/contexts/governance/domain/organization-structure-hierarchy.policy.ts)與[章程](#scope)。

直接 Owner 是同一帳戶的直接 Owner 指派。有效 Owner 同時具備該帳戶成員資格。移轉將操作者的直接指派交給既有成員，其他 Owner 的指派保留。[狀態轉換](../../src/contexts/governance/domain/organization-ownership.policy.ts)

Repository Owner 是 ownerId 指向的使用者或組織。組織 Owner 是對該帳戶具有有效 Owner 身分的人。兩者透過 Account 所有權事實對應。

**贊助頁刊登者**可以是使用者或組織；**收藏者**以自己的 UID 保存目標帳戶 ID。下架會停止目錄和收藏清單的顯示。收藏、Follow 與 Gist 的公開各有自己的讀取規則。

**企業歸附（Enterprise Affiliation）**是組織接受一個 Enterprise 的治理關係；**團隊連結（Team Link）**是該組織對歸附 Enterprise 的特定團隊引用。解除歸附時清除連結，來源 Team 的身分與名冊由原帳戶維護。

**Interface Locale**：本人明確保存的私人呈現偏好；非身分、權限或公開 Profile 事實。未設定不推測、不回填。

#### 渠道綁定與交互

綁定 revision 識別一版渠道設定，Webhook 事件識別用來去重交互。政策、來源及審核版次由[對話模組](resource.model.md#language)定義。

| 詞彙           | 意義                                                      |
| -------------- | --------------------------------------------------------- |
| Resource Scope | 資源類型與穩定 ID 的組合。                                |
| Group Binding  | LINE 群組與資源的關係，涵蓋啟用狀態、能力生效時間及版本。 |
| Capability     | 介面對指定資源型別可提供的操作或通知能力。                |
| 群組查核憑據   | 已驗簽群組事件所建立、供同一帳戶一次使用的限時證明。      |

Conversation Scope 是聊天來源，Interaction Surface 是呈現介面，Interaction Trigger 是觸發動作，Transport Adapter 是協定邊界。業務能力與資源範圍依來源操作定義。`check-in-out` 是簽到簽退渠道能力；`check-in`、`check-out` 是具名意圖，正式場次及位置由 Repository Activity 決定。

「啟用群組」指配對狀態，「啟用能力」指該配對的特定能力生效。操作者的來源權限在執行時另行核對。按鈕與指令見[使用者操作](../development/integrations/line/group.md#使用者操作)。

**綁定作用域**以資源的現行 Owner 和歸屬世代查核綁定。**在席綁定**同時處於啟用狀態且 Bot 仍在群內。

資源世代指同一來源 ID 的一次存在期間；Binding revision 辨識一次配對生命週期。 [群組綁定設計](../design/line/SPEC.md)

#### 來源期限

**來源期限**是 Repository 或 Project 維護的日期。收件匣以 UTC 曆日判斷是否到期，管理接收者、訂閱、派送及已讀狀態。通知完成不等於來源工作完成。

### Relationship · 通用語言

| 語意                 | 定義                                                       |
| -------------------- | ---------------------------------------------------------- |
| Membership 成員資格  | 當前名冊中的直接資格或依來源連結推導的有效資格             |
| Ownership 所有權     | 明確歸屬與直接 Owner 指派；有效 Owner 必須同時符合直接名冊 |
| Access 存取          | 帳戶、團隊與 Owner 名稱空間的進入資格                      |
| Role 角色            | 具名角色值及來源指派，不等於某個 Action 的准許             |
| Permission 權限      | 依名冊、作用域與有效世代推導角色及其來源                   |
| Affiliation 歸屬分類 | 組織的企業歸附、來源 Team 連結；不轉移所有權               |
| Invitation 邀請      | 有期限、發行 attempt 和來源世代的待核銷意圖                |
| Hierarchy 階層       | 同一組織內的團隊父子關係與授權繼承路徑                     |

關係的兩端使用既有來源識別。未建立的政策不從詞彙推導；見[模型](#model)。

<a id="model"></a>

## 模型與生命週期

### 能力與一致性邊界

| 能力              | 模型依據           | 不變量與驗收條件                         |
| ----------------- | ------------------ | ---------------------------------------- |
| Organization 名冊 | 擁有者與版本       | 異動後保留有效 Owner，拒絕過期版本       |
| Relationship 關係 | 主體、方向、範圍   | 純判定不自行寫入名冊                     |
| Access 邀請       | 發行識別與歸屬世代 | 核銷與授予共同成立，過期證據不能重新生效 |

以下依[章程](#scope)區分來源與衍生結果。驗證時固定身分及版本，分別比較成功、拒絕和重送後的狀態。

#### 名稱空間與資源

判定範圍 （Project 或 Repository 容器入口）→ 按 Account 當前名冊判定本人或組織成員；按 Account 當前名冊判定本人或組織成員 （管理）→ 須為有效 Owner；判定範圍 （Repository 個別資源）→ 依來源 Grant、基礎角色與 Team 有效版本推導資格；依來源 Grant、基礎角色與 Team 有效版本推導資格 → 來源交易提交前重查；依來源 Grant、基礎角色與 Team 有效版本推導資格 （Summary Grant）→ 只涵蓋摘要。

<a id="model-2"></a>

### 資格計算

[有效組織成員資格](../../src/contexts/governance/domain/organization-membership.aggregate.ts) = 直接名冊 ∪（企業名冊 ∩ 同企業當前連結團隊成員）。失去最後來源即失去組織基礎權限。單庫授權獨立判定，企業團隊不授予組織 Owner 或組織團隊身分。此規則採用 [GitHub Enterprise Teams](https://docs.github.com/en/enterprise-cloud@latest/admin/managing-accounts-and-repositories/managing-users-in-your-enterprise/create-enterprise-teams) 的免邀請與基礎權限行為。

<a id="model-3"></a>

#### 企業有效組織資格

依 GitHub Enterprise Cloud 的 [Abilities of roles in an enterprise](https://docs.github.com/en/enterprise-cloud@latest/admin/managing-accounts-and-repositories/managing-roles-in-your-enterprise/abilities-of-roles)，一般使用者在企業旗下任一組織具有有效成員或 Owner 資格，即具有該企業的組織成員資格。[Enterprise teams](https://docs.github.com/en/enterprise-cloud@latest/admin/managing-accounts-and-repositories/managing-users-in-your-enterprise/create-enterprise-teams) 指派也可建立這項來源。

[enterpriseMembershipSources](../../src/contexts/governance/domain/organization-account-effective-membership.policy.ts) 消費同一次 Organization 成員查詢的快照，依本人、當前企業歸屬和組織 ID 去重。每次重讀重新計算，不持久化衍生名冊。直接加入與團隊指派同時存在時，失去其中一條路徑仍保留該組織。跨組織撤權只移除失效的來源，組織改隸後依新歸屬計算。空集合不成立。企業直接名冊、獨立單庫授權均不能單獨建立此資格。

此結果不授予企業管理權、其他組織的進入權或儲存庫讀權。特殊管理角色、Managed Users、Guest Collaborator 與 Internal Repository 政策尚未納入。未來授權須在來源操作重新取得當前事實，不得信任目錄回傳值。

#### 團隊與單庫角色

[企業團隊的單庫追加角色](../../src/contexts/governance/domain/organization-structure-repository-links.policy.ts)依 GitHub Enterprise Cloud 的 [Enterprise teams](https://docs.github.com/en/enterprise-cloud@latest/admin/managing-accounts-and-repositories/managing-users-in-your-enterprise/create-enterprise-teams) 提供跨組織協作。IAM 只投影當前企業、已連結團隊與企業名冊交集，保留團隊來源。組織團隊階層與維護資格不繼承此投影。各連結以建立時組織版本識別，既有連結視為第 0 代。解除或脫離企業後移除該連結世代，其他連結不變。組織級角色與企業強制授權不在本契約內。

組織成員依同一份名冊中直接加入的團隊，繼承同組織祖先團隊的儲存庫角色。授權世代須符合授權來源團隊，斷鏈或循環不產生繼承。繼承不授予祖先團隊成員資格。解除父子關係後，下次讀取依當前名冊重算，保留其他有效來源。

[有效角色推導](../../src/contexts/governance/domain/iam-authorization-permission.policy.ts)是純領域服務，輸入為 UID、來源庫及當前 Account 快照。owner、有效直接角色、組織基礎權限及相符世代的團隊授權可分別貢獻有效角色；公開標題與具名摘要另行判定。封存限制可異動的操作。結果可重算，不另存一份有效成員或有效角色清單。[有效 Owner](../../src/contexts/governance/domain/organization-ownership.policy.ts)要求同一帳戶上的直接 Owner 指派與直接名冊資格同時成立。

[資格異動](../../src/contexts/governance/application/organization-change-owner-eligibility.command.ts)以版本化名冊為邊界。團隊清單與名冊只呈現歸屬該帳戶的 Team。加入與移除團隊成員均須核對 Team 歸屬與 User 的直接名冊資格；交易核對帳戶版本且須能安全推進版本。任一受影響的連結組織無法更新時，整筆成員異動回傳衝突。Account 也可透過其 Owner 命令改變直接指派。兩條路徑作用於同一組事實。[成員命令](../../src/contexts/governance/application/organization-change-team-membership.command.ts)

[個人帳戶](../../src/contexts/governance/domain/organization-account-access-account.policy.ts)只允許非空的本人識別，查詢結果須與請求識別一致。公開 Profile 只要求已登入的讀者。[進入 Team](../../src/contexts/governance/domain/organization-membership-access-directory.policy.ts)須同時屬於選定帳戶、團隊歸屬帳戶及團隊。

<a id="model-5"></a>

### 邀請與核銷

IAM 管理發行、到期、收件人及單次核銷。帳戶加入依直接名冊政策。庫角色的允許範圍由 [Repository](../../src/contexts/collaboration/domain/repository-grants.policy.ts) 決定，發邀請與提交直接授權共用同一判定。既有核銷收據不能恢復後來撤銷的授權。

- 接受具名邀請 → 存在且本人為受邀人？；存在且本人為受邀人？ （否）→ forbidden；存在且本人為受邀人？ （是）→ attempt 相符？。
- attempt 相符？ （否）→ conflict；attempt 相符？ （是）→ 當前狀態；當前狀態 （accepted）→ 回既有成功。
- 當前狀態 （非 pending）→ conflict；當前狀態 （pending）→ 發起權、歸屬世代、未封存且受邀帳戶存在？；發起權、歸屬世代、未封存且受邀帳戶存在？ （否）→ 記 failed 並回 conflict。
- 發起權、歸屬世代、未封存且受邀帳戶存在？ （是）→ Grant 寫入成功？；Grant 寫入成功？ （否）→ conflict；Grant 寫入成功？ （是）→ 記 accepted。

[邀請意圖](../../src/contexts/governance/ports/inbound/iam-invitations.in-port.ts)共用 InvitationTarget（ownerId、選填 repositoryId）。ID 定位邀請，attempt 定位發行；再發行核對前次 attempt。清單用同一時刻，僅 pending 於 `now >= expiresAt` 讀為 expired，原紀錄不變。預覽不核銷；單次連結在同一交易重查發起權、世代、資源及接受者。具名核銷的 Grant 與 accepted 同交易，失敗不發權。[邀請模型](../../src/contexts/governance/domain/iam-invitation.aggregate.ts) · [核銷政策](../../src/contexts/governance/application/iam-access-invitation.command.ts)

<a id="model-6"></a>

### 資格與授權寫入的分工

- **authorization** 由 IAM 提供無狀態 Domain Service。Repository Role 及其來源是此次決策值；名冊、Team 世代、庫歸屬與封存狀態來自本次來源讀取。查權不產生可延用的授權事件。
- **membership** 的增減成員指令直接呼叫組織所有權服務。移除直接 Owner 由 Account 的 remove 負責。IAM 不組裝替代名冊。[成員可見性](../../src/contexts/governance/application/organization-change-owner-eligibility.command.ts) · [交易組裝](../../src/bootstrap/operations/iam/membership/iam-membership.server.ts)
- **存取邀請與核銷**的根是 AccessInvitation。目標 Scope 和 Attempt 定位一次發行，逾期是依時間判斷的狀態。Invitation 定義邀請純模型；IAM 管理邀請紀錄與核銷生命週期。Repository 持有具名摘要讀權與個人直接角色，Account 持有成員事實。核銷、寫入資格及記錄結果共用交易；獨立提交 accepted 會使拒絕與成功紀錄矛盾。

**Repository 角色與優先順序。** Relationship 的[角色值](../../src/contexts/governance/domain/iam-authorization-role.vo.ts)供[授權評估](../../src/contexts/governance/domain/iam-authorization-permission.policy.ts)與公開驗證使用。[Repository 角色接點](../../src/contexts/collaboration/contracts/repository-role.schema.ts)由[授權輸入](../../src/contexts/collaboration/contracts/repository-manage-access-input.schema.ts)和[寫入 Port](../../src/contexts/collaboration/ports/outbound/repository-manage-access.out-port.ts)共用。

**團隊治理。** [Team](../../src/contexts/governance/domain/organization-account-team.aggregate.ts)裁定建立、換父團隊、改名、可見性與刪除。建立時由用例提供新世代及建立者，保留既有成員與世代的編輯不能改變團隊身分。有子團隊不可刪除，跨帳戶連結由刪除交易重驗。

**團隊資格轉移。** [團隊資格規則](../../src/contexts/governance/domain/organization-membership.aggregate.ts)從名冊與 Team 快照計算指派；Application 先確認管理資格及帳戶版本，再提交完整團隊清單。這個快照是本次決策輸入，Account 仍是團隊結構與名冊的唯一來源。

對同一來源交易，以同一份 Repository 與 Account 事實分別評估完整庫讀權和有效 Owner 資格。具名用例再套用所需權限，直接庫角色或摘要讀權不會變成有效 Owner。

<a id="model-7"></a>

### 帳戶與外部身分的協作

[Organization 管理帳戶、名稱與名冊](organization.model.md#model)。IAM 在同一交易讀取當前版本及世代，判定有效權限。

#### 個人資源與衍生事實

[Gist](gist.model.md#model) 獨立管理發布與修訂。Profile Status 依期限與觀看者解析。Follow 是不同 UID 的有向關係。首次 Issue 成就消費 Repository 已提交的關閉事實並保留首次結果；來源 Issue 的歷史仍歸 Repository。[Gist](../../src/contexts/collaboration/domain/gist-publication-gist.aggregate.ts) · [Profile](../../src/contexts/engagement/domain/social-profile-status.vo.ts) · [Follow](social.model.md#domain-follow-cases) · [成就](../../src/contexts/engagement/domain/recognition-achievement-issue-achievement.entity.ts)

<a id="model-9"></a>

#### 模組裁定

IAM 以可拒絕的決策劃分三個模組。關係是描述角色來源的詞彙。目錄查詢、Session 投影和憑證格式均無需另立治理根。

| L4            | 決策與證據                                                                                                                                                                                                    | 一致性及限制                                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity      | [綁定](../../src/contexts/governance/domain/iam-identity-line-binding.entity.ts)核對主識別與替代入口。[工作階段用例](../../src/contexts/governance/application/iam-session-identity.service.ts)讀取當前帳戶。 | 登入、續用和全部撤銷各自重查。雙憑證須同一 UID。Cookie 格式與外部撤銷留在技術端。                                                                   |
| Authorization | [有效角色](../../src/contexts/governance/domain/iam-authorization-permission.policy.ts)以目前名冊、來源和世代計算可用資格。                                                                                   | 同一快照內評估獨立來源。公開摘要與移交重設由 [Repository](../../src/contexts/collaboration/domain/repository-access.policy.ts) 決定。               |
| Invitation    | [邀請](../../src/contexts/governance/domain/iam-invitation.aggregate.ts)定位目標、發行次別、核銷資格及結果。                                                                                                  | [清單](../../src/contexts/governance/application/iam-read-invitations.query.ts)只在單次讀取共用同帳戶事實。接受時重新判定，來源寫入與核銷共同提交。 |

帳戶、團隊和公開名稱的決策查 [Organization](organization.model.md#model)。個人展示和追蹤查 [Social](social.model.md#model)，端點與私訊同意分別查 [Channel](channel.model.md#model) 及 [Notification](notification.model.md#model)。

[治理帳戶](../../src/contexts/governance/domain/organization-account-governed-account.entity.ts)比較名冊、父團隊與團隊世代，決定失效範圍。即使名冊相同，重設父團隊仍可能改變有效授權。唯有歸附變更才推進歸附世代。

**企業歸附與團隊連結。** [歸附規則](../../src/contexts/governance/domain/organization-structure-affiliation.policy.ts)以組織狀態與企業團隊快照裁定歸附、解除與連結。Organization 持有歸附，Enterprise 提供受版本保護的來源。建立企業、重新歸附或解離時，組織在同一次寫入推進歸附世代並清空團隊連結及其世代。單獨增刪連結保留其他連結的世代，重建的連結使用下一個組織版本。

首次完成 Issue 成就是 Recognition 依已提交的 Repository 關閉事實授予。授予時以同一交易查核該操作者仍有 Profile，延遲的消費在 Profile 移除後不寫入徽章。Repository 的庫內 Workflow Run 各自保存來源執行結果。[成就](../../src/contexts/engagement/domain/recognition-achievement-issue-achievement.entity.ts)

User、Enterprise、Organization 與 Team 的群組設定沿用 Account 的識別與歸屬事實；Bootstrap 將有效治理資料提供給 IAM。 [群組綁定契約](../design/line/SPEC.md)

##### 既有企業認證（P0 合成驗證）

[純轉移](../../src/contexts/governance/domain/organization-account-verification.entity.ts)以同一企業世代的最新案件與當前資格為輸入，回傳新狀態或拒絕。企業識別與世代、受審資料版、案件 ID 分別防止資源重建、內容變動及另案後的錯用。治理 version 不能替代受審資料版。一次送件只允許一次結案，修正另案為待核定選項。核准結果只適用同世代同資料版，不增加授權。正式企業資料未增加認證欄位，開發試點另存於下列隔離集合。

##### 開發頻道合成案件

`accountReviewTrials/{trial}` 以 Bot 與雙方測試身分的組合識別隔離範圍，保存固定合成企業目前的核對案件。`events/{id}` 依 Bot 與 Webhook 事件識別防重，成功時保存轉移後的快照。僅按鍵直接存取，無清單索引。核對通過不建立企業或授予服務權限。

<a id="model-12"></a>

#### LINE 私聊註冊

已驗簽私聊以目的 Bot、Login Channel 與 LINE subject 隔離草稿。限 10 分鐘，交易拒絕逾時，Firestore TTL 另清理。事件時間單調推進，同毫秒不同事件不推進，須重送新訊息。

輸入「註冊」重啟並核對 Bot，由 Messaging API 取得同一 LINE Subject 的顯示名稱（單行、1–50 Unicode 碼點），產生符合 Organization Username 的公開 ID 並保存待確認草稿，呈現名稱與 ID。無法取得有效名稱時關閉草稿並提示重試，不建帳。公開 ID 為系統生成的 member- 前綴及隨機十六進位後綴，不以 LINE 名稱或 LINE ID 推定身分。

使用者按當次確認卡的「確認註冊」，提交前重新核對草稿事件、期限、跨入口身分及名稱資格；公開 ID 已占用時產生新的待確認卡，原期限不延長。新帳戶同交易建立帳戶、LINE 綁定、唯一名稱與完成狀態，提交後建立 Firebase Auth 使用者。

「取消」關閉草稿，舊確認卡不得確認新草稿。有效期內重送原事件或再次按同一完成卡，可核對 UID 後重試 Auth，不能重複占名或建帳。既有與推薦帳戶沿用原契約，不自動改名。

<a id="model-14"></a>

#### 語意與所有權

Relationship 判定治理關係與有效角色。它不擁有來源文件、資料集合或命令交易；以下來源仍各自擁有事實和可提交的狀態。

| 語意        | 純模型／規則                                                                                                                                                                                                                                                                                                    | 來源與一致性邊界                                                                                                                   |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Membership  | [membership](../../src/contexts/governance/domain/organization-membership.aggregate.ts)                                                                                                                                                                                                                         | Account 版本化名冊與 Team；IAM 委派操作                                                                                            |
| Ownership   | [ownership](../../src/contexts/governance/domain/organization-ownership.policy.ts)、[名稱空間](../../src/contexts/governance/domain/organization-account-governance-namespace.vo.ts)                                                                                                                            | Account 版本、直接 Owner 與最後有效 Owner；各資源來源保存當前 Owner                                                                |
| Access      | [Account](../../src/contexts/governance/domain/organization-account-access-account.policy.ts)、[帳戶與團隊入口](../../src/contexts/governance/domain/organization-membership-access-directory.policy.ts)、[Owner namespace](../../src/contexts/governance/domain/organization-ownership-access-owner.policy.ts) | IAM／來源用例以當前可信 Principal 和來源快照決策                                                                                   |
| Role        | [role](../../src/contexts/governance/domain/iam-authorization-role.vo.ts)                                                                                                                                                                                                                                       | Account 基礎權限與 Repository 直接／Team 角色指派                                                                                  |
| Permission  | [permission](../../src/contexts/governance/domain/iam-authorization-permission.policy.ts)                                                                                                                                                                                                                       | 當前角色、Owner、企業資格及團隊世代。操作由 [Repository](../../src/contexts/collaboration/domain/repository-access.policy.ts) 決定 |
| Affiliation | [affiliation](../../src/contexts/governance/domain/organization-structure-affiliation.policy.ts)                                                                                                                                                                                                                | Organization 版本及 Enterprise 端資格；解除歸附清理連結                                                                            |
| Invitation  | [invitation](../../src/contexts/governance/domain/iam-invitation.aggregate.ts)                                                                                                                                                                                                                                  | IAM attempt、世代與期限；核銷和來源 Grant 同一交易                                                                                 |
| Hierarchy   | [Team](../../src/contexts/governance/domain/organization-structure-hierarchy.policy.ts)                                                                                                                                                                                                                         | Account 版本化 Team 與同組織父團隊                                                                                                 |

#### 不變量

- [直接名冊異動](../../src/contexts/governance/domain/organization-ownership.policy.ts)以單一 Enterprise 或 Organization 的原始名冊與直接指派判定。先求有效 Owner，再投影企業團隊帶來的成員。治理寫入不得採用合併後的有效名冊。
- 新增成員或接受邀請不得啟用失效 Owner 指派。若目標不在直接名冊但仍有指派，拒絕加入。有效 Owner 可先撤銷殘留指派，再依新版本加入。系統不自行修補歷史文件。
- 撤銷指派保留成員。移除成員同時清理其指派、公開名冊及團隊資格。轉移只改變直接指派，受讓者須已直接在籍。異動後至少保留一名有效 Owner。

- [帳戶入口](../../src/contexts/governance/domain/organization-membership-access-directory.policy.ts)核對本人與名冊證據。團隊入口要求本人同時在選定帳戶、團隊來源帳戶及團隊名冊內。查詢可額外限縮結果，不能以外部回呼取代任一資格判定。
- 有效 Owner = 直接名冊與直接 Owner 指派的交集；來源寫入須保留至少一位有效 Owner。
- 組織有效成員 = 直接名冊 ∪（企業名冊 ∩ 當前有效連結團隊成員）；不因此成為直接 Owner。
- Account 授權快照須攜帶來源 ID；只有目標組織的當前快照可貢獻組織成員、Owner、基礎或團隊授權。錯誤作用域的快照不可貢獻任何 Account 授權，獨立的直接角色與具名摘要仍依來源事實判定。
- Repository 有效角色取目前各授權來源的最高角色；摘要讀者不授予完整資源操作。封存依既有契約限制異動。
- 團隊父子關係限同一組織且無循環。Issue 父子與阻擋關係由 [Repository](repository.model.md#domain-issue-relation-graph-cases) 判定。
- 邀請的到期、撤銷、核銷與發行 attempt 不可由查詢或舊授權重建；來源核銷和 Grant 一起提交。
- 參與、工作指派、通知、歸屬、父子關係與邀請都不自行授予另一來源的讀寫權。

#### 驗收

核對外域快照、獨立直接角色、摘要讀權、有效團隊世代及失效階層；核對身分邊界。

[Account 交易與治理](organization.invariants.md#ports)、[IAM 資格及核銷](iam.invariants.md#ports)、[Repository 來源與關係圖](repository.invariants.md#ports)保有正式入口與交易證據。純模型使用 TypeScript Native AST/LSP 核對定義與引用，依專案 Oracles 規則探測反例；不以純模型驗證取代交易或平台驗收。

[治理關係總覽圖](#cases-1)只表示語意分類，不決定 Aggregate、集合、Operation 或授權繼承關係。

#### 團隊治理與成員身分公開性

[團隊可見性](https://docs.github.com/en/organizations/organizing-members-into-teams/changing-team-visibility)沿用 `visible`，缺值是 Secret。建立子團隊必須明示 Visible，且整條祖先鏈必須可見。已有父或子團隊時不可切為 Secret。舊資料讀取時忽略涉及 Secret 的父關係，後續寫入團隊名冊時保存修正，不會自動公開。描述由 Team 持有，本專案限制去除首尾空白後 512 個 UTF-16 單位，編輯時省略保留，空字串清除。

[維護者](https://docs.github.com/en/organizations/organizing-members-into-teams/assigning-the-team-maintainer-role-to-a-team-member)是組織團隊直接成員的角色。Owner 對現有成員使用 grant 加上 role 指派或降級。缺少 maintainers 代表沒有委派。每次依當前組織名冊、團隊成員和維護者子集共同驗證。維護者可增減本團隊成員及修改名稱、描述、可見性。角色指派、團隊階層及刪除仍由 Owner 管理。撤銷成員同步清除角色，Repository 獨立計算授權。

[成員身分公開性](https://docs.github.com/en/account-and-profile/how-tos/organization-membership/publicizing-or-hiding-organization-membership)以組織直接名冊的 publicMembers 子集保存，缺值預設 Private。由本人在 People 設定，移出直接名冊同步清除。只有公開的組織會出現在公開 Profile。Owner 取得管理名冊，其他直接成員僅能從組織名冊看到本人和公開身分。企業 Team 衍生資格不建立直接成員紀錄。此偏好不參與授權。所有異動使用既有帳戶版本比對，舊版本回傳衝突。

#### 群組來源與治理分工

[Group Binding 的在席證據](../../src/contexts/communication/domain/channel-group-binding-group-evidence.vo.ts) 判斷事件先後、十分鐘內的單次查證及離群。查證不授予資源權限。[群組綁定](../../src/contexts/communication/domain/channel-group-binding-resource-group.aggregate.ts)核對 Owner 與資源世代，決定狀態與能力起點。重複設定保留原起點；重新啟用或重新授權後，事件時間必須同時達到兩個新門檻。核銷證明、關聯及異動紀錄須同一交易提交。解除後重新查證會建立新版本，不能延續舊政策。外部設定操作名稱與 Firestore 路徑保持不變。

<a id="model-20"></a>

#### 驗收限制 · Access

- **MUST** Apply the [Relationship model](#model-14) to current facts. Organization supplies the observed roster and version. IAM rechecks issuer authority for the current attempt. Bootstrap wires both parties.
- **MUST** Accept invitations and write grants in one transaction; after resend, verify an old attempt cannot accept the new invitation.
- **MUST** Use roster and Team from the same Account version for team eligibility transfers; commands retain Account version-conditional writes.

<a id="model-21"></a>

#### 驗收限制 · Channel binding and interaction

- **MUST** For binding or channel changes, check Bot, group, resource generation and actor separately and verify departure followed by replay. Shared binding checks use Owner, ownership generation, enabled state and presence. Pass evidence to [source use cases](iam.invariants.md#ports-4) without granting resource access.
- **MUST** Establish each bindable type's source-owned eligibility, binding lifecycle and invalidation contract; reuse existing configuration transactions, operation contracts and UI only where those semantics are identical and the source capability is admitted. Channel owns the current binding facts, not the bound resource's Grant or business capability. Keep provider identity and event time distinct from the source decision time; pass a consistent explicit decision time through the same attempt for lookup consumption and activation.
- **MUST NOT** List capabilities without source Operations in the matrix.

<a id="model-22"></a>

#### 驗收限制 · Account changes

- **MUST** Keep account removal checks and cleanup in the [same attempt](iam.invariants.md#ports-3). Verify failed preparation stages no writes. The Auth worker receives only committed deletion jobs.
- **MUST NOT** Infer management rights from directory rows or materialize inherited roster entries into direct membership.

- **MUST** Check the same account's version, direct Owners and membership intersection before organizational changes; verify concurrent changes involving the last Owner.
- **MUST** Trace credential exchange changes through LINE verification and Firebase issuance; test the same person across entry points and mapping conflicts. Check the actual viewer separately for profile reads.
- **MUST** Apply Relationship's affiliation and hierarchy rules to the current source snapshots; Account owns enterprise affiliation and link writes. Enforce eligibility and versions at both ends in the source transaction.

<a id="model-23"></a>

#### 驗收限制 · Personal reminders and announcement read receipts

- **MUST** Check the current authorized announcement version in the receipt transaction. Keep Repository Announcement and Discussion receipts distinct. [Ports](iam.invariants.md#ports-4)
- **MUST** Evaluate source reminders against the current authorized source and UTC day in the subscription transaction. Preserve read state on same-date replay and suppress obsolete receipts after rescheduling.

<a id="model-24"></a>

#### 驗收限制 · Relationship

- **MUST** IAM resolves identity and scoped roles. Organization decides membership and direct ownership. Repository owns Issue participation and repository actions. External consumers use registered IAM contracts.
- **MUST NOT** Treat membership, assignment, collaboration, affiliation, hierarchy, an invitation, or summary access as authorization to a different action or resource.
- **MUST** Evaluate effective Owner as direct assignment intersected with the current direct roster; never promote inherited membership into direct Owner.
- **MUST** Bind Account-derived access to the identity of the requested source account; reject foreign snapshots without discarding independent resource grants.
- **MUST** Evaluate Owner namespace entry separately from individual resource action eligibility; derive roles from current source facts and matching team incarnations.
- **MUST** Recompute roles after revocation, transfer, hierarchy or affiliation changes. Leave summary disclosure and archival restrictions to Repository.
- **MUST** Reject unauthorized or cyclic team hierarchy edges against the current Account version. Enterprise detachment clears enterprise team links.
- **MUST** Treat expired or mismatched invitation generations and attempts according to the invitation contract; source use cases retain atomic redemption and grant writes.
- **MUST NOT** Introduce storage, duplicate source facts, generic relationship CRUD, new Operation IDs, or independent writes through pure models.
- **MUST** Preserve existing source snapshots, transaction boundaries and public contracts. Verify affected callers, negative cases and replay through the owning source.

## 情境與判斷

<a id="cases-1"></a>

### Public URLs

- Repository uses `/{username}/{slug}`; Organization Team uses `/{username}/teams/{slug}`. An owner first sets a Username, then sets the Slug in resource settings. Display names do not reserve names; existing ID-based paths remain usable.
- [Account](../../src/contexts/governance/application/organization-slug.command.ts) checks source permissions, generation, version, current and requested keys, and actor receipts in the same transaction. Archived Repositories are read-only; Team settings require organization management permission and Team entry eligibility.
- `accountSlugs` separately stores immutable name bindings, current names per generation, and success receipts. Transfers or recreation do not inherit the previous generation's name. Resolution requires real-time read eligibility for the Username and source, and returns no target when not found or unauthorized. See [Core Contracts](../../src/core/README.md).

### Relationship Model and Source Responsibilities

Source IDs, versions, Team generations, and current eligibility must be verified again; pure models cannot commit transactions.

<a id="cases-5"></a>

#### Repository Permission Decisions

Implementation follows [resolveRepositoryRole](../../src/contexts/governance/domain/iam-authorization-permission.policy.ts), [effectiveRepositoryPermission](../../src/contexts/collaboration/contracts/repository-permission.schema.ts), [Owner namespace](../../src/contexts/governance/domain/organization-ownership-access-owner.policy.ts), and [Membership](../../src/contexts/governance/domain/organization-membership.aggregate.ts). The branches below describe pure model decision semantics, not new I/O or transaction ordering. Personal Owner management eligibility is independent; organization-derived authorization must use an organization snapshot matching the target ID. Team authorization checks effective membership and incarnation; valid ancestors only grant repository roles, not ancestor membership.

- Current effective members contribute organization-sourced roles only when the target is an organization and the Account snapshot ID matches; direct Owner, base roles, and valid Team generations are evaluated separately.
- Personal Owner and independent direct roles do not depend on the organization snapshot. Take the highest role from valid sources, deciding full read access and operation eligibility separately; archival restricts mutations.
- Public summaries and named summaries are decided separately and are not upgraded to full read access. At commit, the source use case still rechecks eligibility, version, and state.

Owner namespace access and individual resource permissions must be evaluated independently. [Rules and Regression Cases](#cases-6); [Production Source Transactions](repository.invariants.md#ports).

<a id="cases-6"></a>

#### Owner Namespace and Cross-source Snapshots

These are pure decisions of [evaluateResourceOwnerAccess](../../src/contexts/governance/domain/organization-ownership-access-owner.policy.ts), not Repository role authorization: even if a namespace cannot be entered, independent direct roles of a source repository may remain effective; determine them separately under [Permission Decisions](#cases-5).

- Self: `canManage: true`, `ownerVersion: null`.
- Non-self: Only effective members of the matching organization snapshot can enter; only direct Owner can manage, with the source version attached. Otherwise reject (`undefined`).

- [Access Revocation](#domain-authorization-access-cases), [Membership and Concurrency](organization.model.md#domain-membership-cases), [Invitations and Retries](#domain-invitation-decisions-cases)
- Joint commits, rereads after rejection, and retries for source commands are verified by [IAM](iam.invariants.md#ports) and [Repository](repository.invariants.md#ports).

Current roster and generation → Determine effective roles; Resources and direct assignments → Determine effective roles; Team authorization → Determine effective roles; Determine effective roles → Determine eligibility for the current operation.

Remove A's direct membership → Recompute using current roster; Recompute using current roster (valid enterprise-team links remain) → Check organization membership; Recompute using current roster (also inspect direct assignment) → Check direct Owner; Check organization membership -. Must not infer .-> Check direct Owner.

Same actor, direct read access only to R1 → Can read private R1; Same actor, direct read access only to R1 → Reject private R2; Can read private R1 (remove only authorization source) → Recompute R1 eligibility, without retaining the prior allowance.

- [ ] Reevaluate effective roles after roster changes, including operation and test paths.

<a id="domain-authorization-cases"></a>

## Authorization

- [Membership](../../src/contexts/governance/domain/organization-membership.aggregate.ts) · [Ownership](../../src/contexts/governance/domain/organization-ownership.policy.ts)
- [Access](../../src/contexts/governance/domain/organization-account-access-account.policy.ts) · [Role](../../src/contexts/governance/domain/iam-authorization-role.vo.ts) · [Permission](../../src/contexts/governance/domain/iam-authorization-permission.policy.ts)
- [Affiliation](../../src/contexts/governance/domain/organization-structure-affiliation.policy.ts) · [Invitation](../../src/contexts/governance/domain/iam-invitation.aggregate.ts) · [Hierarchy](../../src/contexts/governance/domain/organization-structure-hierarchy.policy.ts)

Existing verification cases: [Access](#domain-authorization-access-cases) · [Membership](organization.model.md#domain-membership-cases) · [Invitation](#domain-invitation-decisions-cases).

[Team links](../../src/contexts/governance/domain/organization-structure-repository-links.policy.ts) follow organization affiliation and team generation. IAM resolves the current role. Repository decides [source actions](../../src/contexts/collaboration/domain/repository-access.policy.ts) and derives [Issue participants](../../src/contexts/collaboration/domain/repository-issue-participants.service.ts).

Directory queries enforce [account and team](../../src/contexts/governance/domain/organization-membership-access-directory.policy.ts) entry before optional consumer filters. Account creation and versioned state belong to [governance state](../../src/contexts/governance/domain/organization-account-governance-state.aggregate.ts).

[Ownership](../../src/contexts/governance/domain/organization-ownership.policy.ts) evaluates direct assignments against the original roster. [Membership](../../src/contexts/governance/domain/organization-membership.aggregate.ts) projects inherited members only after that evaluation. Direct addition and invitation redemption share the same admission rule. A dormant assignment must be revoked before admission. See [IAM-ROSTER-01](../oracles/organization/ownership-transition.md).

<a id="domain-authorization-access-cases"></a>

## Relationship / Access · Access evaluation

Direct references: [change-team-membership.ts](../../src/contexts/governance/application/organization-change-team-membership.command.ts), [invitations.ts](../../src/contexts/governance/ports/inbound/iam-invitations.in-port.ts), [invitation-repositories.ts](../../src/contexts/governance/ports/outbound/iam-invitation-repositories.out-port.ts).

Recheck after removing direct read role for private Repository; consider only Team authorization → Team grant available for reevaluation?; Team grant available for reevaluation? (No) → Deny read; Team grant available for reevaluation? (Yes) → Current membership and Team generation still valid?; Current membership and Team generation still valid? (No) → Deny read; Current membership and Team generation still valid? (Yes) → Read within Team scope, without reusing invalid assignments.

- [ ] Recheck the same operation after role revocation, including operation and test paths.

<a id="domain-identity-cases"></a>

## iam / identity · Identity binding

Direct references: [register-line.ts](../../src/contexts/governance/ports/outbound/iam-register-line.out-port.ts), [registered-line-identity.ts](../../src/contexts/governance/application/iam-registered-line-identity.service.ts).

Check repeated binding of the same external identity.

LINE login has primary binding A? (No, evidence only) → Cannot obtain account; LINE login has primary binding A? (Yes) → Which account does the evidence identify?; Which account does the evidence identify? (A) → registered, obtain A's UID; Which account does the evidence identify? (Cannot obtain the account) → conflict.

- [ ] Check repeated binding of the same external identity, including operation and test paths.

<a id="domain-invitation-decisions-cases"></a>

## Relationship / Invitation · Access invitations

Both preview and redemption require an invitation from a share link specifying a Repository; return `forbidden` if either condition is absent. See [named redemption](#model-5) for invitations to a specified UID.

- Already redeemed by the actor? (Yes) → Return existing success without granting twice; Already redeemed by the actor? (No) → Still pending and initiator eligible?; Still pending and initiator eligible? (No) → conflict.
- Still pending and initiator eligible? (Yes) → Operation; Operation (preview) → Return target and expiry without writing; Operation (redeem) → Recipient eligible?
- Recipient eligible? (No) → forbidden; Recipient eligible? (Yes) → Grant write succeeds?; Grant write succeeds? (No) → conflict.
- Grant write succeeds? (Yes) → Record recipient and accepted in the same transaction.

At expiry, invitations still `pending` are expired. Recheck initiator's current permissions, Repository ownership generation, and non-archived state. Redemption also requires a recipient account and a UID distinct from both initiator and `ownerId`. Existing success reports only redemption outcome; it cannot imply current read access.

Invitation redemption scenario (another person redeems an invitation specifying UID) → Reject; Invitation redemption scenario (specified recipient accepts) → Grant specified scope; Grant specified scope (replay old invitation after revocation) → Removed eligibility is not restored; Invitation redemption scenario (signed-in holder actively accepts a single-use share link) → Obtain only Repository summary read permission.

- [ ] Verify replay results for already redeemed invitations, including operation and test paths.
