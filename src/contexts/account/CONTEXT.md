# Account

Account → LINE 身分與平台 UID 的對應；Account → 組織成員、直接 Owner 與 Team；LINE 身分與平台 UID 的對應 → IAM 評估資格；組織成員、直接 Owner 與 Team → IAM 評估資格；IAM 評估資格 → 涉及資源的操作另交來源用例。

[統一治理模型](../domain-map.md#統一治理模型)

支援子域「帳戶與組織治理」。以帳戶、個人檔案與組織名冊回答「這是誰、屬於哪個帳戶」。Account 保存身分對應及組織事實。IAM 評估資格，Repository／Project 各自保存資源歸屬。 [模型](model.md) · [操作與驗收](ports.md) · [子域與跨域關係](../domain-map.md)

使用者以平台 Session 讀取帳號摘要；Account 先取得 IAM 決策，再讀既有使用者紀錄。

[資源目錄](application/queries/directory/list-directory-page.ts)依本人、組織成員資格與來源回傳的直接授權決定候選 Owner，維護跨 Owner 的續頁位置及讀取預算。指定 Owner 時只查該範圍。目錄不授予資源讀權，Repository 與 Project 每次查詢都自行驗權。公開儲存庫瀏覽直接由 Repository 提供。

[搜尋](application/queries/directory/search-directory.ts)回傳公開個人檔案、組織命中與候選 Owner。Bootstrap 在同一請求組合各來源命中，App 負責呈現排序。詳見[全域資源規格](../../../docs/design/collaboration/global-resource-views.md)。

參見[通用語言](language.md)與[帳號讀取契約](application/queries/directory/read-account.ts)。

[Relationship Owner 領域規則](../relationship/domain/relationship/ownership.ts) 定義同帳戶的成員資格與直接指派如何共同維持最後一位 Owner。

Enterprise 與 Organization 更新時保留穩定帳戶 ID。刪除由有效 Owner 以當前版本執行，仍有專案、儲存庫或旗下組織時回報衝突。團隊更名維持原歸屬，仍有子團隊或組織連結時拒絕刪除。[操作與驗收](../../../tests/integration/resource-lifecycle.test.ts)

[Username](domain/username/username.ts) 的唯一權威是 Account。個人只能管理本人名稱，組織由仍在名冊內的直接 Owner 管理。兩者競爭同一個平台名稱。每次占名、改名與重送在同一交易重查資格。LINE 私聊新註冊時一併占名。既有與推薦帳戶可從個人檔案補填或改名，組織 Owner 可從一般設定管理。未設定名稱不影響登入及既有資源識別。公開網址依登入者與目標的即時查閱資格解析，與改名授權分開。

[公開 Profile](application/queries/profile/read-public-profile.ts) 向已登入的使用者提供可定位的 User ID、顯示名稱，以及本人填寫的 Bio、公司、地點與公開頭像網址。Follow 在 Account 中形成有方向的關係，寫入僅限 Session 本人；私人帳戶與來源資源沿用各自授權。

[本人 Profile HTTP 入口](../../routes/api/handlers/account/profile/user-profile.http.server.ts) 驗證更名與刪除輸入並解析 Session。Account 依已驗證的 UID 更新或移除個人檔案，刪除需明確確認。[更名與重新載入驗收](../../../tests/browser/profile.spec.ts)

企業治理目錄依管理者對企業的當前資格列出實際所屬組織，並區分能否進入及管理個別組織。個人切換器仍以本人 memberships 為來源。企業 Team 的組織指派和解除重用雙方治理資格及版本檢查。團隊網址以組織 ID 和組織內的團隊 UUID 定位可見 Members、Repositories、Child teams、Settings。[治理查詢](../../bootstrap/dependencies/account/firestore/governance.server.ts) · [帳戶頁](../../app/pages/account/owner-account-page.tsx) · [Team 導覽與操作驗收](../../../tests/browser/team-switcher.spec.ts)

組織 Owner 可將團隊移至同組織的另一個父團隊或解除父團隊。命令檢查祖先鏈，拒絕自我、後代及不存在的父團隊，並以組織版本保護並行變更。Child teams 由同一份 parentTeamId 推導。組織 People 的 Organization permissions 與 Enterprise permissions 入口沿用各名冊的授權。[團隊命令](application/commands/team/manage-teams.ts) · [規則案例](tests/application/team/manage-teams.test.ts)

### 所有權、團隊與追蹤

團隊父子關係限同組織、無環，解除父團隊後保留團隊自身與成員；追蹤雙方須為不同使用者。[領域實作](../relationship/domain/relationship/hierarchy.ts) · [相關構件](domain/follow/follow.ts) · [交易與驗收](ports.md)

所有權管理入口的 `inspect` 讀取帳戶版本、成員與直接 Owner，沿用有效 Owner 檢查。讀取與異動共用 HTTP 路徑，異動命令只承接寫入。[請求分派](../../bootstrap/operations/account/ownership/manage-owners.server.ts) · [入口驗收](../../../tests/integration/resource-lifecycle.spec.ts)

個人頁面的追蹤設定使用 POST RPC；驗證 Session 主體後由 Account 的用例判斷自我追蹤與目標可見性。 [Operation 入口與行為驗收](../../../docs/development/operations.md#傳輸入口與意圖的雙向對照)

Account 保存組織成員、直接 Owner、團隊成員及團隊世代。IAM 在 Repository 授權交易中讀取同一份 Account 快照。撤銷成員會終止其組織基礎及團隊來源，仍有效的單庫直接授權可獨立成立。

Profile 狀態由本人設定或清除，可含表情、80 字元訊息及 Busy 標記。狀態到期後停止呈現。可見範圍預設為已登入的個人檔案查閱者。若限定組織，除了本人之外，只有與設定者仍同屬該組織的查閱者可查看。Busy 標記呈現在個人檔案。[狀態入口](../../routes/api/handlers/account/profile/user-profile.http.server.ts) · [瀏覽器驗收](../../../tests/browser/profile.spec.ts)

Sponsors 管理本人與有效 Owner 所屬 Organization 的外部贊助連結。可刊登、下架及收藏連結，下架後從目錄及可見收藏移除。付款由外部網站處理。[入口](../../routes/functions/account/sponsors/sponsors.functions.ts) · [權限與生命週期驗收](../../../tests/integration/account-gists-sponsors.test.ts)

LINE 入口的 Token 依各 Channel 驗證。相同 Provider 的已驗證使用者沿用原 Login 綁定的 Firebase UID；身分綁定衝突時停止登入與註冊，交由核實。[入口與帳戶驗收](../../../tests/firebase/line-identity.spec.ts)

Gist 是 User 的文字片段，刪除帳戶時一併清理。可由擁有者查閱及編輯，其他查閱者只看到公開項目。每帳戶最多 30 筆；編輯與刪除須符合目前版本，容量與版本在同一筆交易核對。[正式入口](../../routes/functions/account/gists/gists.functions.ts) · [交易驗收](../../../tests/integration/account-gists-sponsors.test.ts)

個人檔案可分享 LINE 推薦連結。新使用者確認建帳時，交易僅在推薦人個人帳戶仍存在時記錄 referredBy；既有帳戶沿用首次歸屬。

Account 的帳戶種類為 User、Enterprise、Organization，分別由 `user`、`enterprise`、`organization` Domain Model 表達；Enterprise 與 Organization 共享 `ownership`、`team` 規則，但各有獨立治理根及版本。Account 不是通用寫入聚合。Organization 可獨立或隸屬一個 Enterprise；Team 的所有者是 Enterprise 或 Organization。父子團隊同組織且無環，加入組織保留企業團隊原歸屬。User 與 Organization 各自擁有 Repository 或 Project。移除前檢查依賴並交接，並行治理始終保留有效 Owner。

移除 Profile 時同交易登記以 UID 識別的 Auth 清理，拒絕舊憑證，由排程接續失敗工作。Account 按首次完成 Issue 的事件操作者授予成就，保留首次日期。公開與私人摘要的讀者資格由 [IAM 政策](../iam/CONTEXT.md)判定。[私人摘要測試](tests/application/directory/read-account.test.ts)

[Follow（追蹤）領域契約](domain/follow/README.md)

新增登入渠道前須核定外部識別與現有 UID 的對應及衝突處理。新增帳戶類型前須定義歸屬、有效 Owner 與移除依賴；既有名冊及資格用例仍依[模型](model.md)驗證。

**模組決策。** User、Enterprise、Organization 分別建模。每個治理帳戶以自己的名冊版本管理 Owner 與 Team；只有 Organization 持有企業歸附、Team Link 及庫基礎權限事實。個人資料、身分綁定和個人資源各自有寫入範圍；在 Account 內補列「贊助頁」的刊登與收藏政策，沿用既有公開操作。[模組裁定](model.md#模組裁定)

**能力與事實邊界。** 登入身分、帳戶與名冊提供可追溯的治理事實。Owner 指派、企業歸附、團隊階層依帳戶版本寫入。IAM 可提供資格政策，簽到、合約、專案的狀態由各自的來源用例裁定。 [領域模組](../domain-map.md#domain-module-邊界審查)

企業歸附變更保存獨立 `enterpriseAffiliationVersion`（沿用該次帳戶版本），供 Points 委派在退出及重新歸附後判定失效。既有缺少世代的當前歸附以 0 解讀，不回填；一般名冊或 Team 異動不推進歸附世代。

## 身分映射的生效條件

主綁定以經渠道驗證的 LINE Subject 解析唯一平台 UID；替代入口僅佐證同一主綁定。主綁定缺失而替代綁定已存在，或兩端指向不同 UID，均拒絕交換及註冊；不得以名稱或組織關係推定同一人。未登記者依現行註冊用例原子建立主綁定與使用者。新增渠道須驗證重登、跨入口一致、衝突無副作用及撤權後不能取得原資格。

本人可透過 `account.profile.setInterfaceLocale` 保存私有介面語言偏好（`zh-TW`／`en`）。Session 驗證本人後回傳此欄位；公開 Profile 不揭露。缺少偏好時保留裝置／LINE 語言解析，不推測或回填。更新與刪除均使用同一 users 文件，拒絕過期主體或不存在帳戶。

## 企業認證申請（P0 選定 B，未啟用）

[平台審核設計](../../../docs/design/platform/review.md)已選定既有 Enterprise 送交特定版本的企業資料供平台核對。Account 擬持有申請、修訂、決策歷程與認證結果。核准僅表示該版本通過指定標準。現行建立企業、組織歸附、Owner、公開可見性、贊助頁與其他能力維持原契約。不得由此提案推定已取得權利。

啟用前待產品負責人核定審核目的、申請與代理資格、證明欄位及可接受標準、異動與刪除時的失效政策、撤銷及申訴、保存與清除期限、結果受眾。若改採建立前審核，另行裁定既有建立入口、初始組織與名冊的原子交接及相容性。

**P0.4 台灣首發。** [第 02–04 項決策](../../../docs/design/platform/review.md#p04-台灣首發市場)區分公司登記資料、公司對本案的授權與自然人的法定代表身分。現有合成核准不證明後兩者。試點擬限本國公司總公司，待核定公司範圍、查核標準、可信授權途徑與最小證據。未驗證授權的案件不得推導代表資格。

**LINE 人工審核試用。** [合成旅程](../../../docs/design/platform/review.md#先試-line-人工審核)沿用企業核對轉移。YES 僅核對該版，NO 明示企業名稱不符，重送使用新案。尚未授予正式審核權或啟用真實開通。

**開發頻道試點。** [申請與核對](application/commands/enterprise/review-trial.ts)僅適用於明確配置的一對測試帳號和固定合成企業。YES 即通過，NO 表示名稱不符。雙方可重讀當前結果。此配置不建立正式 Owner 或 IAM 委派。真實收件仍待上列核定。

## 渠道綁定與交互

支援子域「業務交互治理」。Account 擁有渠道綁定與能力窗口。Repository 維護群組打卡結果及簽到簽退紀錄，Repository 收件匣決定事件通知，Content 持有群聊證據、審核與摘要。 [模型](model.md) · [操作與驗收](ports.md) · [子域與跨域關係](../domain-map.md)

Account 管理外部介面與穩定資源識別之間的綁定。現行 LINE 群組可對 User、Enterprise、Organization、Team、Project、Repository 綁定；已交付的簽到簽退及 Issue 關閉通知能力僅適用符合政策的 Repository。簽到簽退能力識別為 `check-in-out`，只表示渠道可提出簽到簽退意圖，不認定出勤或工時。依本次核定的空資料庫前提直接替換舊能力鍵，不設相容別名、雙寫或資料遷移；其他環境若仍有舊綁定，須先經授權確認切換及外部消費者相容性。

[設定 HTTP 入口](../../routes/api/line/group-notifications/route.ts) 解析資源並以已驗證的操作者執行群組綁定設定。[LINE Webhook](../../routes/api/line/webhook/route.ts) 驗簽後辨識命令，依群組、能力、事件時間及來源授權解析唯一目標，再與 MINI App 共用 Repository 活動寫入。

Repository 通知設定的既有 POST 格式與具名資源設定共用群組綁定交易。前者只管理組織 Repository 的在席、有效且已啟用 Issue 關閉通知的綁定。[設定用例](application/commands/group-binding/manage-line-group.ts)

LINE 1:1 Chat 的帳戶連結仍由 Account 流程處理。Rich Menu、Quick Reply 及 Flex 是訊息介面，URI 動作可進入 MINI App，postback 由已驗簽的 Webhook 接收。各介面新增業務入口時應沿用來源 Operation，並以來源操作的契約定義意圖。

[資料所有權、交易與責任矩陣](../../../docs/design/line/group/interaction.md) · [接入與驗收](../../../docs/development/integrations/line/group-integration.md) · [時間邊界](tests/domain/group-binding/group-time.test.ts) · [交互與重送](../../../tests/integration/line-group-interaction.test.ts)

[交互入口與驗收](../../../docs/design/line/group/interaction.md#交互入口與驗收)

群組查核憑據限原帳戶於捕捉後十分鐘內使用一次。群組能力須同時具有有效綁定、啟用狀態及來源當下授權。群組命令的來源異動、交互結果與待回覆工作原子提交。對話模組每次政策提交、查閱或派送前消費現行綁定、在席及資源世代。群組設定面板使用 Repository 的打卡資格與 Repository 的派送資格計算可用能力。[對話治理](../content/CONTEXT.md#群聊與證據)

六種資源共用綁定生命週期。來源管理資格須於操作時重讀。

## 個人提醒與公告已讀

個人公告已讀依接收者及公告來源世代保存版次。讀取與標記前由 Content 或 Repository 的具名公告來源和 IAM 檢查公告仍有效且具有完整讀權。Discussion 公告與 Content 公告採不同 receipt 命名空間；修訂及移轉使先前 receipt 不適用，撤回拒絕查閱與標記。

來源期限提醒是個人訂閱；具目前讀權的使用者由 Milestone 或 Project Date Field 訂閱，既有每日 Cron 觸發 Account 依 UTC 曆日評估具名來源，實際送達為應用內 receipt。相同日期重送保留已讀，改期隱藏舊 receipt，來源結案、移除、撤權或世代變更停止派送。每位接收者最多 100 個啟用訂閱；每次 Cron 處理最多 100 筆到期檢查，超額留待下次執行。此能力不聲稱 LINE 推播或分鐘精準排程。

## 平台審核通知（候選，未啟用）

[審核通知旅程](../../../docs/design/platform/review.md)若啟用，須依 Account 已接受的具名事件，判斷個人收件資格、去重與派送。案件清單及進度仍由 Account 提供。站內可見與 LINE 一對一推播各自判定，不繼承群組通知資格。啟用前須核定事件與受眾、通知偏好、可揭露摘要、撤權或改綁處置、失敗重試上限與人工接手。真實渠道收送需另驗。
