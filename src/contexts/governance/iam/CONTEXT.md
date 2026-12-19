# IAM

**Current · iam** — IAM 保有身分、資格及邀請。Profile、Follow 與贊助頁歸 Social，成就歸 Recognition，綁定歸 Channel，提醒與已讀歸 Notification。 [Target and transfer conditions](../../responsibility-transfer.md) · [L2 review](../AGENTS.md)

## 使命與責任邊界

讓來源操作能辨認可信主體及當前資格。帳戶管理者維護名冊，受邀者決定是否接受。

- **自主決策**　Organization 持有名冊。IAM 核對主體、綁定、邀請與有效資格。
- **協作邊界**　提供主體、關係及有效世代。來源仍須判定作業、資源狀態與操作權。
- **生效依據**　由[模型](model.md)界定成立條件，由[契約](ports.md)確認已開放的操作。候選、歷史及遷移說明不授予新能力。

## 業務情境與驗收依據

IAM 使用 [Organization](../organization/CONTEXT.md) 的版本與世代。個人發表由 [Gist](../../collaboration/gist/CONTEXT.md) 決策。下文 Account 名冊與名稱屬上游事實。

Repository 持有單庫角色指派。Access 以來源授權和 Account 名冊判定有效資格，來源用例在交易內重驗操作與狀態。詳見[帳戶](#account)、[關係](model.md#語意與所有權)及[責任邊界](#iam-收斂目標與責任邊界)。

[模型](model.md) · [操作與驗收](ports.md) · [子域與跨域關係](../../domain-map.md)

成員與角色的有效性由 IAM 根據來源事實判斷。[企業有效組織資格](model.md#企業有效組織資格)由 IAM 彙整，與企業帳戶切換、直接 Owner 和單庫角色分開判定。私人帳號摘要限 Session 本人。已登入者可讀取其他使用者的公開 Profile 摘要。匿名容器讀取另由來源用例驗證所有者已公開的投影。

參見[通用語言](language.md)與[帳號讀取契約](../organization/application/queries/directory/read-account.ts)。

[資格異動用例](../organization/application/commands/membership/change-owner-eligibility.ts)將具名意圖與預期版本交給 Account。Account 在同一帳戶維持最後一位有效 Owner。

成員清單由 IAM 套用管理權並投影成員與團隊摘要。IAM 組裝接入 Account 提供的已版本化資料，查詢與異動共用同一資料來源。[成員查詢](../organization/application/queries/membership/read-members.ts) · [成員資格驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/team-membership.test.ts)

具名摘要讀權只涵蓋單庫摘要，不授予 Read 角色或成員資格。企業 Administrators 首版只列同時在企業直接名冊且具直接 Owner 指派者。[角色推導](domain/authorization/permission.ts)與[讀權決策](../../collaboration/repository/domain/repository/access.ts) · [具名讀權驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-named-access.test.ts)

IAM 持有 accessInvitations 與歷次重發紀錄。已驗證 Principal 可查本人收件匣或可治理範圍。邀請七日內可接受，接受、撤銷、重送均比對 attempt，重發保留前次紀錄。

- 邀請方式 （指定收件人）→ 站內 UID 收件匣；站內 UID 收件匣 （接受成員邀請）→ 單一帳戶成員資格；站內 UID 收件匣 （接受單庫具名邀請）→ 邀請有指定角色？。
- 邀請有指定角色？ （有）→ Repository 依邀請保存的角色寫入個人直接角色；邀請有指定角色？ （無）→ Repository 僅新增該庫具名摘要讀者；邀請方式 （儲存庫管理者建立）→ 七日單次分享連結。
- 七日單次分享連結 （持有人登入並主動接受）→ Repository 僅新增該庫具名摘要讀者。

單次連結只存憑證摘要，預覽不寫入。接受時同交易重驗受邀者、發起人現行資格、資源歸屬、移轉代次及期限，再經資料所有者契約寫入授權。連結核銷與新增直接讀者共同提交。

Outside Collaborator 至少在該組織一庫有有效個人直接角色，且無有效組織成員資格（含連結企業團隊）。僅摘要讀權不列入。[伺服器入口](../../../routes/functions/access/access-invitations.functions.ts) · [邀請用例](application/commands/grant/access-invitation.ts) · [交易與分類驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/access-invitations.test.ts) · [瀏覽器驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/named-access.spec.ts)

## 成員資格、直接授權與有效權限

撤銷 Owner 或移除成員均移除直接 Owner 身分。具名邀請的到期狀態、Repository 可讀性及成員資格由各自模型判定。[Account 名冊規則](../organization/domain/ownership/ownership.ts) · [交易與驗收](ports.md)

單庫具名邀請可指定協作角色。個人庫接受 write，組織庫接受本平台目前的 Read、Triage、Write、Maintain、Admin。GitHub 的 Moderate 另有內容管理權限，採納時須先列出適用操作及其授權規則。[GitHub 組織庫角色](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/repository-roles-for-an-organization)

## 資源操作能力

以已驗證 Principal、資源與 Scope 決定有效權限，無有效依據即拒絕。成員資格與直接／團隊角色分開，角色指派只能授予符合範圍的 User 或 Team。組織團隊的個人成員也須具有組織資格；基礎權限、繼承、直接指派與政策限制共同決定操作資格。Follow、網址中的帳戶或視圖切換均無授權效果。

Repository 的 Read、Triage、Write、Maintain、Admin 按命令判定。拆解至少 Triage，移轉查兩端；Project 的逐專案 Read、Write、Admin 為目標設計；現行操作依專案及來源容器資格授權。Project Write 不能代為改寫 Issue；履約驗收另查明確能力。收錄項目的清單、計數、搜尋、通知、匯出及快取均服從兩端當下讀權。企業或組織授權的 Scope 經 Account 當前歸屬解析。[本人／他人／匿名政策驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/domain/relationship/can-read-account.test.ts)

**模組決策。** IAM 保留資格異動與邀請核銷的用例及交易責任；純授權評估與關係模型由 [Relationship](model.md) 提供。`domain/relationship/invitation` 中的實體以「存取邀請」命名，實際授權寫入由來源所有者承接。[模型](model.md#資格與授權寫入的分工)

**能力與事實邊界。** 以來源授權事實判定某個 Actor 對已解析 Resource 的 Action 資格。邀請生命週期由 IAM 持有；名冊、直接 Owner 與庫角色分別由 Account 與 Repository 提供及寫入。 [領域模組](../../domain-map.md#domain-module-邊界審查) · [本域模型](model.md)

## 平台審核資格（候選，未啟用）

[企業認證試點](../../../../docs/design/platform/review.md)擬由 IAM 按已驗證 UID、審核類別、範圍與具名 Action 評估有效委派。平台營運方尚須核定首批委派權威、授予與撤回程序、有效期、利益衝突及無合格審核人時的處置。資格來源未確定前不開放任何人。企業 Owner、群組成員、通知收件人或其他領域的審核人均不自動取得資格。案件來源負責當前案件限制與提交時重驗。

## IAM 收斂目標與責任邊界

**架構決策。** Account、Relationship 與 Access 是同一 Context 內的能力。以下以模組名區分業務責任。應用與模型沿用共同的分層目錄，公開契約由 IAM 統一提供。既有帳戶、邀請和來源 Grant 的版本、識別、資料鍵及重送語意保持不變。

<a id="目標所有權"></a>

### 模組所有權

| IAM 內部模組 | 承擔的業務責任與權威                                                                                                                                                         | 不由該模組承擔                                                                         |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Account      | User、Enterprise、Organization 的身分、帳戶生命週期、名稱與身分綁定；識別所需 Profile 及本人帳戶設定；以各治理帳戶為根保存名冊、直接 Owner、Team、企業歸附、Team Link 及版本 | 企業策略與組織營運決策；人力資源配置、出勤、工時、資源內容與個人業務內容               |
| Relationship | 身分及治理關係的純語意、有效資格、角色／權限／授權語意、治理階層及歸附規則；明定兩端、Scope、生命週期及衍生條件                                                              | 獨立關係資料庫、通用 Graph 或 CRUD；來源資源歸屬、工作指派與業務關係的權威寫入         |
| Access       | 具名存取資格評估、成員資格／授權異動協調、邀請與核銷、授予／撤銷／委派的有效性及其可追溯歷史；以當前來源事實與具名 Action 判定存取                                           | 代替來源資源擁有者寫入其 Grant、決定業務合法狀態、授予未定的政策或開放原本不允許的操作 |

帳戶名稱或外部身分不得取代資源本身的穩定 ID；Team 不等於營運資源或人力排班。Account 的治理事實、Access 的邀請 Aggregate 與來源資源仍各有獨立一致性邊界，Relationship 不新增持久化根。跨模組共享的是具名語言和必要不變量，不是單一 Account/IAM 大聚合或全域角色表。

### 排除邊界與來源責任

- Repository、Project、Resource 等業務來源持有資源識別、歸屬、生命週期、狀態、來源 Grant／角色指派及各操作的業務規則；IAM 評估治理資格、協調變更，不擁有來源事實或替代來源用例。Repository Issue 指派、父子／依賴圖、Project 收錄、財務核准與帳本、人力出勤與工時、文件引用及保存均屬相應來源。通用純關係規則可供來源使用，但不能由此將業務關係或專屬不變量移入 IAM。
- IAM 保留推薦與目錄組合入口。社群、成就、Gist、通道及通知能力依[移交清冊](../../responsibility-transfer.md#phase-5-12--5-14)分別管理。
- Firebase Auth、LINE Token 驗證、憑證交換與外部傳輸屬信任邊界或 Integration；IAM 定義可信 Principal／外部身分與平台 UID 的業務映射、帳戶狀態及治理資格。LINE Rich Menu、App、Routes、SDK、Firestore、快取、搜尋、通知與 Bootstrap 不擁有授權政策，也不憑介面、渠道或衍生資料授權。

### 治理契約與驗收門檻

IAM 的對外契約回答「誰、以何種有效資格、在何 Scope、對哪項來源資源、能否提出具名 Action」；來源回答「本次業務意圖、前置條件、狀態轉移及結果是否成立」。依 [RG-01～RG-08](../../domain-map.md#共同治理不變量) 守住來源權威、最小權限、原子性及歷史。

- **MUST** 身分、名冊、成員、直接 Owner、Team 世代、實際 Resource 與授權來源按其身分及當前版本評估；拒絕缺失、錯誤 Scope 或失效的必要授權依據，保留其他經證明仍合法的獨立授權來源。
- **MUST** 以可信 Actor、具名 Action 及來源當前狀態預設拒絕；區分目錄、摘要、完整讀取、異動及管理，明確匿名公開揭露；來源用例於充分一致性邊界重驗資格與業務政策，包括清單、計數、快取、事件派送、匯出和跨資源操作的各端讀寫權。
- **MUST** 維持名冊與直接 Owner 交集及至少一位有效 Owner，區分繼承資格、直接資格與摘要授權；邀請核銷、來源 Grant 和必要記錄共用 TransactionScope，撤銷、移轉、過期、世代及重送不得復活失效資格。
- **MUST NOT** 以集中治理為由引入平行名冊、複製來源 Grant、抹平來源語意的通用全域權限引擎、跨資源通用管理 API、獨立關係儲存、單一大聚合或存取結果作為新的授權權威。
- **MUST** 變更模組邊界時，以 TypeScript Native AST/LSP 及依賴檢查確認准入與無循環。正式入口測試須涵蓋跨作用域拒絕、撤權、最後 Owner 並行、邀請重送與原子核銷。Graphify 與 Oracles 可輔助查找依賴及反例。
- **MUST NOT** 將未驗收的目標當作已生效的事實移交、匯入准入或授權效果。
- **MUST** 維持已發布 Operation ID、HTTP/RPC/LINE 契約與必要資料及歷史的相容性；若需要破壞性變更或資料遷移，另依既有規則取得授權。

後續移交須按[演進規則](../../domain-map.md#evolution演進決策)逐項列出消費者、交易、保存義務與驗收證據。

## Account

Account → LINE 身分與平台 UID 的對應；Account → 組織成員、直接 Owner 與 Team；LINE 身分與平台 UID 的對應 → IAM 評估資格；組織成員、直接 Owner 與 Team → IAM 評估資格；IAM 評估資格 → 涉及資源的操作另交來源用例。

[統一治理模型](../../domain-map.md#統一治理模型)

支援子域「帳戶與組織治理」。以帳戶、個人檔案與組織名冊回答「這是誰、屬於哪個帳戶」。Account 保存身分對應及組織事實。IAM 評估資格，Repository／Project 各自保存資源歸屬。 [模型](model.md) · [操作與驗收](ports.md) · [子域與跨域關係](../../domain-map.md)

使用者以平台 Session 讀取帳號摘要；Account 先取得 IAM 決策，再讀既有使用者紀錄。

[資源目錄](application/queries/directory/list-directory-page.ts)依本人、組織成員資格與來源回傳的直接授權決定候選 Owner，維護跨 Owner 的續頁位置及讀取預算。指定 Owner 時只查該範圍。目錄不授予資源讀權，Repository 與 Project 每次查詢都自行驗權。公開儲存庫瀏覽直接由 Repository 提供。

[搜尋](../organization/application/queries/directory/search-directory.ts)回傳公開個人檔案、組織命中與候選 Owner。Bootstrap 在同一請求組合各來源命中，App 負責呈現排序。詳見[全域資源規格](../../../../docs/design/collaboration/global-resource-views.md)。

參見[通用語言](language.md)與[帳號讀取契約](../organization/application/queries/directory/read-account.ts)。

[Relationship Owner 領域規則](../organization/domain/ownership/ownership.ts) 定義同帳戶的成員資格與直接指派如何共同維持最後一位 Owner。

Enterprise 與 Organization 更新時保留穩定帳戶 ID。刪除由有效 Owner 以當前版本執行，仍有專案、儲存庫或旗下組織時回報衝突。團隊更名維持原歸屬，仍有子團隊或組織連結時拒絕刪除。[操作與驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/resource-lifecycle.test.ts)

[Username](../organization/domain/username/username.ts) 的唯一權威是 Account。個人只能管理本人名稱，組織由仍在名冊內的直接 Owner 管理。兩者競爭同一個平台名稱。每次占名、改名與重送在同一交易重查資格。LINE 私聊新註冊時一併占名。既有與推薦帳戶可從個人檔案補填或改名，組織 Owner 可從一般設定管理。未設定名稱不影響登入及既有資源識別。公開網址依登入者與目標的即時查閱資格解析，與改名授權分開。

[公開 Profile](../../engagement/social/application/queries/profile/read-public-profile.ts) 向已登入的使用者提供可定位的 User ID、顯示名稱，以及本人填寫的 Bio、公司、地點與公開頭像網址。Follow 在 Account 中形成有方向的關係，寫入僅限 Session 本人；私人帳戶與來源資源沿用各自授權。

[本人 Profile HTTP 入口](../../../routes/api/handlers/iam/profile/user-profile.http.server.ts) 驗證更名與刪除輸入並解析 Session。[Account 用例](../../engagement/social/application/commands/profile/change-user-profile.ts)依已驗證的 UID 更新或移除個人檔案，刪除需明確確認。[更名與重新載入驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/profile.spec.ts)

企業治理目錄依管理者對企業的當前資格列出實際所屬組織，並區分能否進入及管理個別組織。個人切換器仍以本人 memberships 為來源。企業 Team 的組織指派和解除重用雙方治理資格及版本檢查。團隊網址以組織 ID 和組織內的團隊 UUID 定位可見 Members、Repositories、Child teams、Settings。[治理查詢](../../../bootstrap/dependencies/account/firestore/governance.server.ts) · [帳戶頁](../../../app/pages/iam/account/owner-account-page.tsx) · [Team 導覽與操作驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/team-switcher.spec.ts)

組織 Owner 可將團隊移至同組織的另一個父團隊或解除父團隊。命令檢查祖先鏈，拒絕自我、後代及不存在的父團隊，並以組織版本保護並行變更。Child teams 由同一份 parentTeamId 推導。組織 People 的 Organization permissions 與 Enterprise permissions 入口沿用各名冊的授權。[團隊命令](../organization/application/commands/team/manage-teams.ts) · [規則案例 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/application/team/manage-teams.test.ts)

### 所有權、團隊與追蹤

團隊父子關係限同組織、雙方 Visible 且無環，解除父團隊後保留團隊自身與成員；追蹤雙方須為不同使用者。[領域實作](../organization/domain/structure/hierarchy.ts) · [相關構件](../../engagement/social/domain/follow/follow.ts) · [交易與驗收](ports.md)

所有權管理入口的 `inspect` 讀取帳戶版本、成員與直接 Owner，沿用有效 Owner 檢查。讀取與異動共用 HTTP 路徑，異動命令只承接寫入。[請求分派](../../../bootstrap/operations/account/ownership/manage-owners.server.ts) · [入口驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/resource-lifecycle.spec.ts)

個人頁面的追蹤設定使用 POST RPC；驗證 Session 主體後由 Account 的用例判斷自我追蹤與目標可見性。 [Operation 入口與行為驗收](../../../../docs/development/operations.md#傳輸入口與意圖的雙向對照)

Account 保存組織成員、直接 Owner、團隊成員及團隊世代。IAM 在 Repository 授權交易中讀取同一份 Account 快照。撤銷成員會終止其組織基礎及團隊來源，仍有效的單庫直接授權可獨立成立。

Profile 狀態由本人設定或清除，可含表情、80 字元訊息及 Busy 標記。[狀態政策](../../engagement/social/domain/profile/status.ts)只允許沿用仍有效的期限，到期後停止呈現。可見範圍預設為已登入的個人檔案查閱者。若限定組織，除了本人之外，只有與設定者仍同屬該組織的查閱者可查看。Busy 標記呈現在個人檔案。[狀態入口](../../../routes/api/handlers/iam/profile/user-profile.http.server.ts) · [瀏覽器驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/profile.spec.ts)

Sponsors 管理本人與有效 Owner 所屬 Organization 的外部贊助連結。可刊登、下架及收藏連結，下架後從目錄及可見收藏移除。付款由外部網站處理。[入口](../../../routes/functions/iam/sponsors/sponsors.functions.ts) · [權限與生命週期驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/account-gists-sponsors.test.ts)

LINE 入口的 Token 依各 Channel 驗證。相同 Provider 的已驗證使用者沿用原 Login 綁定的 Firebase UID；身分綁定衝突時停止登入與註冊，交由核實。[入口與帳戶驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/firebase/line-identity.spec.ts)

Gist 是 User 的文字片段，刪除帳戶時一併清理。可由擁有者查閱及編輯，其他查閱者只看到公開項目。每帳戶最多 30 筆；編輯與刪除須符合目前版本，容量與版本在同一筆交易核對。[正式入口](../../../routes/functions/iam/gists/gists.functions.ts) · [交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/account-gists-sponsors.test.ts)

個人檔案可分享 LINE 推薦連結。新使用者確認建帳時，交易僅在推薦人個人帳戶仍存在時記錄 referredBy；既有帳戶沿用首次歸屬。

Account 的帳戶種類為 User、Enterprise、Organization，分別由 `user`、`enterprise`、`organization` Domain Model 表達；Enterprise 與 Organization 共享 `ownership`、`team` 規則，但各有獨立治理根及版本。Account 不是通用寫入聚合。Organization 可獨立或隸屬一個 Enterprise；Team 的所有者是 Enterprise 或 Organization。父子團隊同組織且無環，加入組織保留企業團隊原歸屬。User 與 Organization 各自擁有 Repository 或 Project。移除前檢查依賴並交接，並行治理始終保留有效 Owner。

移除 Profile 時同交易登記以 UID 識別的 Auth 清理，拒絕舊憑證，由排程接續失敗工作。Account 按首次完成 Issue 的事件操作者授予成就，保留首次日期。公開與私人摘要的讀者資格由 [IAM 政策](CONTEXT.md)判定。[私人摘要測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/application/directory/read-account.test.ts)

[Follow（追蹤）領域契約](../../engagement/social/domain/follow/README.md)

新增登入渠道前須核定外部識別與現有 UID 的對應及衝突處理。新增帳戶類型前須定義歸屬、有效 Owner 與移除依賴；既有名冊及資格用例仍依[模型](model.md)驗證。

**模組決策。** User、Enterprise、Organization 分別建模。每個治理帳戶以自己的名冊版本管理 Owner 與 Team；只有 Organization 持有企業歸附、Team Link 及庫基礎權限事實。個人資料、身分綁定和個人資源各自有寫入範圍；在 Account 內補列「贊助頁」的刊登與收藏政策，沿用既有公開操作。[模組裁定](model.md#模組裁定)

**能力與事實邊界。** 登入身分、帳戶與名冊提供可追溯的治理事實。Owner 指派、企業歸附、團隊階層依帳戶版本寫入。IAM 可提供資格政策，簽到、合約、專案的狀態由各自的來源用例裁定。 [領域模組](../../domain-map.md#domain-module-邊界審查)

企業歸附變更保存獨立 `enterpriseAffiliationVersion`（沿用該次帳戶版本），供 Points 委派在退出及重新歸附後判定失效。既有缺少世代的當前歸附以 0 解讀，不回填；一般名冊或 Team 異動不推進歸附世代。

### 身分映射的生效條件

主綁定以經渠道驗證的 LINE Subject 解析唯一平台 UID；替代入口僅佐證同一主綁定。主綁定缺失而替代綁定已存在，或兩端指向不同 UID，均拒絕交換及註冊；不得以名稱或組織關係推定同一人。未登記者依現行註冊用例原子建立主綁定與使用者。新增渠道須驗證重登、跨入口一致、衝突無副作用及撤權後不能取得原資格。

本人可透過 `account.profile.setInterfaceLocale` 保存私有介面語言偏好（`zh-TW`／`en`）。Session 驗證本人後回傳此欄位；公開 Profile 不揭露。缺少偏好時保留裝置／LINE 語言解析，不推測或回填。更新與刪除均使用同一 users 文件，拒絕過期主體或不存在帳戶。

### 企業認證申請（P0 選定 B，未啟用）

[平台審核設計](../../../../docs/design/platform/review.md)已選定既有 Enterprise 送交特定版本的企業資料供平台核對。Account 擬持有申請、修訂、決策歷程與認證結果。核准僅表示該版本通過指定標準。現行建立企業、組織歸附、Owner、公開可見性、贊助頁與其他能力維持原契約。不得由此提案推定已取得權利。

啟用前待產品負責人核定審核目的、申請與代理資格、證明欄位及可接受標準、異動與刪除時的失效政策、撤銷及申訴、保存與清除期限、結果受眾。若改採建立前審核，另行裁定既有建立入口、初始組織與名冊的原子交接及相容性。

**P0.4 台灣首發。** [第 02–04 項決策](../../../../docs/design/platform/review.md#p04-台灣首發市場)區分公司登記資料、公司對本案的授權與自然人的法定代表身分。現有合成核准不證明後兩者。試點擬限本國公司總公司，待核定公司範圍、查核標準、可信授權途徑與最小證據。未驗證授權的案件不得推導代表資格。

**LINE 人工審核試用。** [合成旅程](../../../../docs/design/platform/review.md#先試-line-人工審核)沿用企業核對轉移。YES 僅核對該版，NO 明示企業名稱不符，重送使用新案。尚未授予正式審核權或啟用真實開通。

**開發頻道試點。** [申請與核對](../organization/application/commands/enterprise/review-trial.ts)僅適用於明確配置的一對測試帳號和固定合成企業。YES 即通過，NO 表示名稱不符。雙方可重讀當前結果。此配置不建立正式 Owner 或 IAM 委派。真實收件仍待上列核定。

### 渠道綁定與交互

支援子域「業務交互治理」。Channel 擁有渠道綁定、能力窗口、群聊證據與審核。Workforce 維護打卡收據與場次，Notification 裁決通知與摘要。 [模型](model.md) · [操作與驗收](ports.md) · [子域與跨域關係](../../domain-map.md)

Account 管理外部介面與穩定資源識別之間的綁定。現行 LINE 群組可對 User、Enterprise、Organization、Team、Project、Repository 綁定；已交付的簽到簽退及 Issue 關閉通知能力僅適用符合政策的 Repository。簽到簽退能力識別為 `check-in-out`，只表示渠道可提出簽到簽退意圖，不認定出勤或工時。依本次核定的空資料庫前提直接替換舊能力鍵，不設相容別名、雙寫或資料遷移；其他環境若仍有舊綁定，須先經授權確認切換及外部消費者相容性。

[設定 HTTP 入口](../../../routes/api/line/group-notifications/route.ts) 解析資源並以已驗證的操作者執行群組綁定設定。[LINE Webhook](../../../routes/api/line/webhook/route.ts) 驗簽後辨識命令，依群組、能力、事件時間及來源授權解析唯一目標，再與 MINI App 共用 Repository 活動寫入。

Repository 通知設定的既有 POST 格式與具名資源設定共用群組綁定交易。前者只管理組織 Repository 的在席、有效且已啟用 Issue 關閉通知的綁定。[設定用例](../../communication/channel/application/commands/group-binding/manage-line-group.ts)

LINE 1:1 Chat 的帳戶連結仍由 Account 流程處理。Rich Menu、Quick Reply 及 Flex 是訊息介面，URI 動作可進入 MINI App，postback 由已驗簽的 Webhook 接收。各介面新增業務入口時應沿用來源 Operation，並以來源操作的契約定義意圖。

[資料所有權、交易與責任矩陣](../../../../docs/design/line/group/interaction.md) · [接入與驗收](../../../../docs/development/integrations/line/messaging-api/chat/group/README.md) · [時間邊界 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/domain/ownership/group-time.test.ts) · [交互與重送 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-interaction.test.ts)

[交互入口與驗收](../../../../docs/design/line/group/interaction.md#交互入口與驗收)

群組查核憑據限原帳戶於捕捉後十分鐘內使用一次。群組能力須同時具有有效綁定、啟用狀態及來源當下授權。群組命令的來源異動、交互結果與待回覆工作原子提交。對話模組每次政策提交、查閱或派送前消費現行綁定、在席及資源世代。群組設定面板使用 Repository 的打卡資格與 Repository 的派送資格計算可用能力。[對話治理](../../collaboration/repository/CONTEXT.md#群聊與證據)

六種資源共用綁定生命週期。來源管理資格須於操作時重讀。

### 個人提醒與公告已讀

個人公告已讀依接收者及公告來源世代保存版次。讀取與標記前由 Repository 的獨立公告或 Discussion 公告來源和 IAM 檢查公告仍有效且具有完整讀權。Discussion 公告與 Content 公告採不同 receipt 命名空間；修訂及移轉使先前 receipt 不適用，撤回拒絕查閱與標記。

來源期限提醒是個人訂閱；具目前讀權的使用者由 Milestone 或 Project Date Field 訂閱，既有每日 Cron 觸發 Account 依 UTC 曆日評估具名來源，實際送達為應用內 receipt。相同日期重送保留已讀，改期隱藏舊 receipt，來源結案、移除、撤權或世代變更停止派送。每位接收者最多 100 個啟用訂閱；每次 Cron 處理最多 100 筆到期檢查，超額留待下次執行。此能力不聲稱 LINE 推播或分鐘精準排程。

### 平台審核通知（候選，未啟用）

[審核通知旅程](../../../../docs/design/platform/review.md)若啟用，須依 Account 已接受的具名事件，判斷個人收件資格、去重與派送。案件清單及進度仍由 Account 提供。站內可見與 LINE 一對一推播各自判定，不繼承群組通知資格。啟用前須核定事件與受眾、通知偏好、可揭露摘要、撤權或改綁處置、失敗重試上限與人工接手。真實渠道收送需另驗。

## Relationship · 章程

Relationship 是 IAM 內的純關係模型，由本域各用例及經登記的 Repository 消費者共用。它統一業務詞彙、關係型別及確定性規則，不另建關係資料庫或可泛化授權的 Graph。

Account 保持成員名冊、直接 Owner、Team、企業歸附及連結的唯一寫入權威；IAM 保持邀請的持久化、具名意圖及核銷交易；Repository 保持庫的角色指派、Issue 指派、關係圖版本、協作事件及來源讀寫資格。各來源的操作及既有識別不變。

[領域模型](model.md) · [通用語言](language.md) · [公開契約](ports.md)

[唯一關係總覽圖](README.md#diagram-overview)；全庫直接依賴以[架構與驗收](../../../../docs/development/architecture.md#context-內部構件與跨域協作)為準。

[Preference](../../platform/preference/CONTEXT.md) decides the supported language and expected subject. IAM retains authenticated transport and session projection.
