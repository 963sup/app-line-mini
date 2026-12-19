# IAM 領域模型

## 能力與一致性邊界

| 能力              | 模型依據           | 不變量與驗收條件                         |
| ----------------- | ------------------ | ---------------------------------------- |
| Account 名冊      | 擁有者與版本       | 異動後保留有效 Owner，拒絕過期版本       |
| Relationship 關係 | 主體、方向、範圍   | 純判定不自行寫入名冊                     |
| Access 邀請       | 發行識別與歸屬世代 | 核銷與授予共同成立，過期證據不能重新生效 |

以下依[章程](CONTEXT.md)區分來源與衍生結果。驗證時固定身分及版本，分別比較成功、拒絕和重送後的狀態。

[Account 領域模型](#account-領域模型) · [Relationship · 領域模型](#relationship--領域模型)

**名稱空間與資源**

判定範圍 （Project 或 Repository 容器入口）→ 按 Account 當前名冊判定本人或組織成員；按 Account 當前名冊判定本人或組織成員 （管理）→ 須為有效 Owner；判定範圍 （Repository 個別資源）→ 依來源 Grant、基礎角色與 Team 有效版本推導資格；依來源 Grant、基礎角色與 Team 有效版本推導資格 → 來源交易提交前重查；依來源 Grant、基礎角色與 Team 有效版本推導資格 （Summary Grant）→ 只涵蓋摘要。

[名稱空間政策](domain/relationship/access-owner.ts)

## 資格計算

[有效組織成員資格](domain/relationship/membership.ts) = 直接名冊 ∪（企業名冊 ∩ 同企業當前連結團隊成員）。失去最後來源即失去組織基礎權限。單庫授權獨立判定，企業團隊不授予組織 Owner 或組織團隊身分。此規則採用 [GitHub Enterprise Teams](https://docs.github.com/en/enterprise-cloud@latest/admin/managing-accounts-and-repositories/managing-users-in-your-enterprise/create-enterprise-teams) 的免邀請與基礎權限行為。

### 企業有效組織資格

依 GitHub Enterprise Cloud 的 [Abilities of roles in an enterprise](https://docs.github.com/en/enterprise-cloud@latest/admin/managing-accounts-and-repositories/managing-roles-in-your-enterprise/abilities-of-roles)，一般使用者在企業旗下任一組織具有有效成員或 Owner 資格，即具有該企業的組織成員資格。[Enterprise teams](https://docs.github.com/en/enterprise-cloud@latest/admin/managing-accounts-and-repositories/managing-users-in-your-enterprise/create-enterprise-teams) 指派也可建立這項來源。

[enterpriseMembershipSources](domain/account/effective-membership.ts) 消費同一次 IAM 成員查詢的快照，依本人、當前企業歸屬和組織 ID 去重。每次重讀重新計算，不持久化衍生名冊。直接加入與團隊指派同時存在時，失去其中一條路徑仍保留該組織。跨組織撤權只移除失效的來源，組織改隸後依新歸屬計算。空集合不成立。企業直接名冊、獨立單庫授權均不能單獨建立此資格。

此結果不授予企業管理權、其他組織的進入權或儲存庫讀權。特殊管理角色、Managed Users、Guest Collaborator 與 Internal Repository 政策尚未納入。未來授權須在來源操作重新取得當前事實，不得信任目錄回傳值。

### 團隊與單庫角色

[企業團隊的單庫追加角色](domain/relationship/repository-links.ts)依 GitHub Enterprise Cloud 的 [Enterprise teams](https://docs.github.com/en/enterprise-cloud@latest/admin/managing-accounts-and-repositories/managing-users-in-your-enterprise/create-enterprise-teams) 提供跨組織協作。IAM 只投影當前企業、已連結團隊與企業名冊交集，保留團隊來源。組織團隊階層與維護資格不繼承此投影。各連結以建立時組織版本識別，既有連結視為第 0 代。解除或脫離企業後移除該連結世代，其他連結不變。組織級角色與企業強制授權不在本契約內。

組織成員依同一份名冊中直接加入的團隊，繼承同組織祖先團隊的儲存庫角色。授權世代須符合授權來源團隊，斷鏈或循環不產生繼承。繼承不授予祖先團隊成員資格。解除父子關係後，下次讀取依當前名冊重算，保留其他有效來源。[單庫、團隊清單與分頁驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/global-resource-pages.test.ts)

[有效角色推導](domain/relationship/permission.ts)是純領域服務，輸入為 UID、來源庫及當前 Account 快照。owner、有效直接角色、組織基礎權限及相符世代的團隊授權可分別貢獻有效角色；公開標題與具名摘要另行判定。封存限制可異動的操作。結果可重算，不另存一份有效成員或有效角色清單。[有效 Owner](domain/relationship/ownership.ts)要求同一帳戶上的直接 Owner 指派與直接名冊資格同時成立。

[資格異動](application/commands/membership/change-owner-eligibility.ts)以版本化名冊為邊界。團隊清單與名冊只呈現歸屬該帳戶的 Team。加入與移除團隊成員均須核對 Team 歸屬與 User 的直接名冊資格；交易核對帳戶版本且須能安全推進版本。任一受影響的連結組織無法更新時，整筆成員異動回傳衝突。Account 也可透過其 Owner 命令改變直接指派。兩條路徑作用於同一組事實。[成員命令](application/commands/membership/change-team-membership.ts)

[個人帳戶](domain/relationship/access-account.ts)只允許非空的本人識別，查詢結果須與請求識別一致。公開 Profile 只要求已登入的讀者。[進入 Team](domain/relationship/access-directory.ts)須同時屬於選定帳戶、團隊歸屬帳戶及團隊。

## 邀請與核銷

IAM 管理發行、到期、收件人及單次核銷。帳戶加入依直接名冊政策。庫角色的允許範圍由 [Repository](../repository/domain/repository/grants.ts) 決定，發邀請與提交直接授權共用同一判定。既有核銷收據不能恢復後來撤銷的授權。

- 接受具名邀請 → 存在且本人為受邀人？；存在且本人為受邀人？ （否）→ forbidden；存在且本人為受邀人？ （是）→ attempt 相符？。
- attempt 相符？ （否）→ conflict；attempt 相符？ （是）→ 當前狀態；當前狀態 （accepted）→ 回既有成功。
- 當前狀態 （非 pending）→ conflict；當前狀態 （pending）→ 發起權、歸屬世代、未封存且受邀帳戶存在？；發起權、歸屬世代、未封存且受邀帳戶存在？ （否）→ 記 failed 並回 conflict。
- 發起權、歸屬世代、未封存且受邀帳戶存在？ （是）→ Grant 寫入成功？；Grant 寫入成功？ （否）→ conflict；Grant 寫入成功？ （是）→ 記 accepted。

[邀請意圖](application/ports/in/grant/invitations.ts)共用 InvitationTarget（ownerId、選填 repositoryId）。ID 定位邀請，attempt 定位發行；再發行核對前次 attempt。清單用同一時刻，僅 pending 於 `now >= expiresAt` 讀為 expired，原紀錄不變。預覽不核銷；單次連結在同一交易重查發起權、世代、資源及接受者。具名核銷的 Grant 與 accepted 同交易，失敗不發權。[邀請模型](domain/relationship/invitation.ts) · [核銷政策](application/commands/grant/access-invitation.ts)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

## 資格與授權寫入的分工

- **authorization** 由 Relationship 提供無狀態 Domain Service。Repository Role 及其來源是此次決策值；名冊、Team 世代、庫歸屬與封存狀態來自本次來源讀取。查權不產生可延用的授權事件。
- **membership** 的輸出 Port 只接受增減成員及移除直接 Owner 的意圖。相容動作 `revoke-owner` 映射為 Account 的 `remove`，IAM 不組裝替代名冊。[資格用例](application/commands/membership/change-owner-eligibility.ts) · [交易組裝](../../bootstrap/operations/iam/membership/change-owner-eligibility.server.ts)
- **存取邀請與核銷**的根是 AccessInvitation。目標 Scope 和 Attempt 定位一次發行，逾期是依時間判斷的狀態。Relationship 定義邀請純模型；IAM 管理邀請紀錄與核銷生命週期。Repository 持有具名摘要讀權與個人直接角色，Account 持有成員事實。核銷、寫入資格及記錄結果共用交易；獨立提交 accepted 會使拒絕與成功紀錄矛盾。

**Repository 角色與優先順序。** Relationship 的[角色值](domain/relationship/role.ts)供[授權評估](domain/relationship/permission.ts)與公開驗證使用。[Repository 角色接點](../repository/contracts/repository-role.ts)由[授權輸入](../repository/contracts/operations/access/manage-access.input.ts)和[寫入 Port](../repository/application/ports/out/access/manage-access.ts)共用。

**團隊治理。** [Team](domain/account/team.ts)裁定建立、換父團隊、改名、可見性與刪除。建立時由用例提供新世代及建立者，保留既有成員與世代的編輯不能改變團隊身分。有子團隊不可刪除，跨帳戶連結由刪除交易重驗。

**團隊資格轉移。** [團隊資格規則](domain/relationship/membership.ts)從名冊與 Team 快照計算指派；Application 先確認管理資格及帳戶版本，再提交完整團隊清單。這個快照是本次決策輸入，Account 仍是團隊結構與名冊的唯一來源。

對同一來源交易，以同一份 Repository 與 Account 事實分別評估完整庫讀權和有效 Owner 資格。具名用例再套用所需權限，直接庫角色或摘要讀權不會變成有效 Owner。

## Account 領域模型

### 帳戶種類、聚合與身分

Account 名冊允許的具名意圖 （加入成員）→ Account 查核目標 User，IAM 判定操作者為有效 Owner；Account 名冊允許的具名意圖 （移除成員）→ 同步撤銷直接指派；Account 名冊允許的具名意圖 （單獨撤銷直接 Owner）→ 保留成員資格；Account 名冊允許的具名意圖 （授予或移轉）→ 變更直接 Owner 指派。

[名冊異動](domain/relationship/ownership.ts)

企業團隊異動涉及多個連結組織時，交易先驗各版本可安全加一，否則團隊、組織與存取通知均不變。治理名冊與直接 Owner 皆未變仍驗權及版本，成功沿用原版、不寫入。全域目錄由 Account 維護跨 Owner 游標及讀取預算，來源只回授權列與續讀位置。

Account 是 User、Enterprise、Organization 三種來源模型的聯合，不是三種帳戶共同的寫入聚合。Account Directory Entry 是受授權的讀取投影，不具來源寫入權。

| Domain Module                                 | Domain Model                                                           | 專屬責任與 Aggregate Boundary                                                                                                                                  |
| --------------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [username](domain/username/username.ts)       | UsernameState、UsernameReceipt                                         | 同一交易保護現名、不可移轉的名稱綁定與請求收據                                                                                                                 |
| [account](domain/account/user.ts)             | User                                                                   | 平台 UID 識別自然人；本人帳戶及註冊／移除的身分生命週期。Profile、LineBinding、Gist 等仍按原有不變量各自維護，不納入一個巨型聚合。                             |
| [account](domain/account/enterprise.ts)       | Enterprise                                                             | 每個企業 ID／version 是獨立治理根，含企業名冊、Owner、Team；企業必須由獨立 Organization 建立，不隸屬其他企業。旗下組織由其歸附事實推導，不保存第二份組織名單。 |
| [account](domain/account/organization.ts)     | Organization、EnterpriseAffiliation                                    | 每個組織 ID／version 是獨立治理根，含自己的名冊、Owner、Team、可選企業歸附及獨立歸附世代。庫的基礎權限設定也是組織來源事實，由 IAM 評估。                      |
| [account](domain/account/governed-account.ts) | GovernedAccount、[GovernanceState](domain/account/governance-state.ts) | Enterprise／Organization 共用治理規則及初始有效 Owner；不為 User 建立成員名冊。建立及寫入檢查種類，不能將組織專屬欄位寫入 Enterprise。                         |
| [account](domain/account/team.ts)             | Team、Team Link、Parent Team                                           | Team 歸屬其 Enterprise 或 Organization；父子關係僅適用組織。企業團隊連結引用來源 Team，不複製名冊。                                                            |

組織成員頁僅編輯 `members` 直接名冊。企業團隊資格由團隊或組織連結管理。資源授權與本人目錄各依一致快照中的企業歸附、團隊連結與名冊推導[有效資格](model.md#資格計算)，不得回寫聯集。企業團隊名冊變更須同交易更新連結組織版本，使舊版命令衝突。僅透過企業團隊加入者以個人存取訊號更新目錄。
[連結與撤權交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/team-membership.test.ts) · [帳戶切換驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/team-switcher.spec.ts)

Enterprise 建立與起始 Organization 的歸附共同提交；歸附、解除與 Team Link 依既有交易及雙端資格／版本護欄。Enterprise Owner 資格不自動授予 Organization Owner 資格。User 或 Organization 可擁有 Repository／Project；其來源所有權由各目的 Context 保存，不在 Account 重複記錄。

Firestore 保留 `users/{uid}`、`accounts/{accountId}` 及既有識別和世代。組織變更連結時在同一交易更新選填的 `teamLinkVersions`，僅記錄當前連結的建立版本。讀取 Adapter 以現有帳戶名稱空間映射治理模型；不寫入額外 discriminator、不新增根集合、不回填。公開 Operation ID 維持不變。本人目錄以選填的 `viaEnterpriseTeam` 標示僅經企業團隊加入的組織。

[OwnershipSnapshot](domain/relationship/ownership.ts) 將成員與直接 Owner 指派綁定到同一個帳戶 ID 和版本，供跨資源授權及邀請判定唯讀使用。[MembershipRoster](domain/relationship/membership.ts) 另含可公開成員及團隊名冊，供名冊查詢和異動使用。兩者都不獨立持久化。

[帳戶名稱空間](domain/relationship/governance-namespace.ts)區分既有組織與企業識別，拒絕團隊路徑。外部輸入仍須通過完整 UUID 檢查。Team ID 依歸屬定位，parentTeamId 限同組織。設置或更換父團隊時，從指定父團隊沿同一帳戶快照上溯，拒絕歸屬不符、斷鏈或循環。解除僅驗子團隊歸屬。團隊目錄、更名、刪除與新增企業團隊連結都以來源團隊的 ownerAccountId 核對歸屬。移除成員同時處理 Owner 資格。Account 要求至少一名有效 Owner，IAM 評估操作者資格及異動，雙方共用版本化儲存介面提交。[所有權](domain/relationship/ownership.ts) · [治理服務與條件寫入](application/services/ownership/ownership.ts) · [父團隊](domain/relationship/hierarchy.ts) · [治理交易](../../infrastructure/persistence/iam/firestore/ownership.server.ts)

LINE 身分解析以主綁定決定是否已註冊，替代識別與主 UID 不一致時停止。個人檔案刪除與 Auth 清理工作一併登記，外部身分移除失敗可接續。Core 提供 Principal 形狀，驗證 Token、簽發及刪除 Auth 使用者由技術 Adapter 執行。[身分政策](domain/identity/line-binding.ts) · [清理用例](application/commands/identity/delete-firebase-identity.ts)

### Username 一致性邊界

[Username 目標](domain/username/username.ts)只接受個人 UID 或組織識別。Profile 顯示名稱與 LINE 綁定不參與目標識別。沿用 [Core 命名規格](../../core/README.md#公開名稱與轉址規格)。`users` 或 `accounts` 的 `username` 欄位持有現名與獨立版本，缺欄位代表尚未設定、版本 0。實際改名才加一，與組織治理版本分開。每個正規化名稱只占用一個 `accountUsernames/{name}` 文件，值為固定 kind 和 ID。新增綁定只可建立，不能覆寫。讀取歷史名稱時核對目標存續、權限和現名反向綁定。刪除帳戶後保留名稱，停止解析，穩定 ID 不得重用。

`accountUsernameReceipts` 以登入者與 requestId 的穩定 tuple 雜湊為鍵，保存目標、正規化名稱、預期版本與結果版本。成功及同名確認都寫收據，同名不更新現名。完全相同的重送回傳當時結果，不回寫舊版本。後續狀態須重讀。相同請求鍵換意圖、競爭失敗或版本過期回傳 conflict。必要綁定缺失回傳 inconsistent。這些拒絕均無寫入。結果未確認時使用原鍵重送。收據及歷史綁定不設自動過期，尚無獨立事件消費者。

### 個人資源與衍生事實

Gist 以 ID 識別，欄位內容、公開性及 revision 共同描述一版。單一帳戶的 Gist 庫是容量邊界；建立檢查 30 筆上限，編刪檢查該筆版本。建立沒有公開的請求識別，回應遺失須先查列表。Profile Status 依期限與觀看者解析。Follow 是不同 UID 的有向關係。首次 Issue 成就消費 Repository 已提交的關閉事實並保留首次結果；來源 Issue 的歷史仍歸 Repository。[Gist](domain/gist/gist.ts) · [Profile](domain/profile/status.ts) · [Follow](domain/follow/README.md) · [成就](domain/achievement/issue-achievement.ts)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

### 模組裁定

每個模組依其有權接受或拒絕的業務變更劃分。原 User、Organization、Enterprise、Team 是帳戶種類或內部實體。原 Ownership 涵蓋治理初始化與群組配對，兩者有不同的版本及終止條件，分屬 Account 與 Group Binding。直接 Owner 的指派和失效由 Relationship 判定。

| 模組               | 權威、角色與一致性                                                                                                                                                                                                                                                   |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| account            | 共用規則作用於各個獨立的 Enterprise／Organization 治理根。直接 Owner 是名冊上的指派，Team 是有身分的實體。改父團隊檢查整條祖先鏈；成員與 Owner 的交集須在相同帳戶版本成立。Directory 組合讀取，沒有自己的名冊。                                                      |
| identity           | 綁定以已驗證身分解析 UID，登入及群組操作共用解析。個人刪除與技術清理可分次完成。保留 Account，其他登入渠道依 [來源章程](CONTEXT.md) 的身分映射與衝突條件核定。                                                                                                       |
| profile            | Profile Status 是依時限及觀看者評估的值。修改顯示名稱不影響登入與公開名稱的綁定。                                                                                                                                                                                    |
| follow             | 兩個 UID 識別一條有向關係，建立或取消追蹤不修改個人檔案，也不授予資源資格。                                                                                                                                                                                          |
| username           | 以穩定 ID 主張名稱。改名保留歷史綁定，不改變身分、名冊或授權。Address 依現行來源資格解析，沒有獨立的帳戶生命週期。                                                                                                                                                   |
| relationship       | 依現行名冊與來源世代判定邀請、成員和授權。核銷與來源異動共同提交。已生效的授權由其來源撤回。                                                                                                                                                                         |
| group-binding      | 依資源、群組與來源世代決定配對、停用與解除。群組在席證據不取代個人身分驗證或來源管理權。                                                                                                                                                                             |
| reminder           | 使用者管理訂閱與已讀狀態。期限由來源持有，發送前重查資格與日期。                                                                                                                                                                                                     |
| gist               | 個人 Gist 庫承擔容量不變量，Gist 是其中有版本的實體。剩一個名額的競爭建立需在同一個庫裁決。                                                                                                                                                                          |
| achievement        | 以來源關閉事實判定是否取得個人徽章，首次取得結果屬 Account。Repository 依自己的訂閱另記 Run。                                                                                                                                                                        |
| sponsors（贊助頁） | 刊登資料屬 User／Organization，收藏集合屬登入者。[贊助頁用例](application/commands/sponsors/manage-sponsors.ts)以當前組織 Owner 資格決定刊登權；[收藏政策](domain/sponsors/sponsor-page.ts)依交易所讀的刊登狀態與收藏 ID 判定每人 100 筆上限。下架後查詢隱去舊收藏。 |

贊助頁公開 URL、描述及刊登狀態已有明確語意；外站付款沒有回寫本域的成交事實。

[治理帳戶](domain/account/governed-account.ts)比較名冊、父團隊與團隊世代，決定失效範圍。即使名冊相同，重設父團隊仍可能改變有效授權。唯有歸附變更才推進歸附世代。[撤權驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/domain/ownership/direct-owners.test.ts)

**企業歸附與團隊連結。** [歸附規則](domain/relationship/affiliation.ts)以組織狀態與企業團隊快照裁定歸附、解除與連結。Organization 持有歸附，Enterprise 提供受版本保護的來源。建立企業、重新歸附或解離時，組織在同一次寫入推進歸附世代並清空團隊連結及其世代。單獨增刪連結保留其他連結的世代，重建的連結使用下一個組織版本。

首次完成 Issue 成就是 Account 依已提交的 Repository 關閉事實授予。授予時以同一交易查核該操作者仍有 Profile，延遲的消費在 Profile 移除後不寫入徽章。Repository 的庫內 Workflow Run 各自保存來源執行結果。[成就](domain/achievement/issue-achievement.ts)

User、Enterprise、Organization 與 Team 的群組設定沿用 Account 的識別與歸屬事實；Bootstrap 將有效治理資料提供給 IAM。 [群組綁定契約](../../../docs/design/line/group/interaction.md)

#### 既有企業認證（P0 合成驗證）

[純轉移](domain/account/verification.ts)以同一企業世代的最新案件與當前資格為輸入，回傳新狀態或拒絕。企業識別與世代、受審資料版、案件 ID 分別防止資源重建、內容變動及另案後的錯用。治理 version 不能替代受審資料版。一次送件只允許一次結案，修正另案為待核定選項。核准結果只適用同世代同資料版，不增加授權。正式企業資料未增加認證欄位，開發試點另存於下列隔離集合。

#### 開發頻道合成案件

`accountReviewTrials/{trial}` 以 Bot 與雙方測試身分的組合識別隔離範圍，保存固定合成企業目前的核對案件。`events/{id}` 依 Bot 與 Webhook 事件識別防重，成功時保存轉移後的快照。僅按鍵直接存取，無清單索引。核對通過不建立企業或授予服務權限。

### LINE 私聊註冊

已驗簽私聊以目的 Bot、Login Channel 與 LINE subject 隔離草稿。限 10 分鐘，交易拒絕逾時，Firestore TTL 另清理。事件時間單調推進，同毫秒不同事件不推進，須重送新訊息。

輸入「註冊」重啟並核對 Bot，由 Messaging API 取得同一 LINE Subject 的顯示名稱（單行、1–50 Unicode 碼點），產生符合 Core Username 的公開 ID 並保存待確認草稿，呈現名稱與 ID。無法取得有效名稱時關閉草稿並提示重試，不建帳。公開 ID 為系統生成的 member- 前綴及隨機十六進位後綴，不以 LINE 名稱或 LINE ID 推定身分。

使用者按當次確認卡的「確認註冊」，提交前重新核對草稿事件、期限、跨入口身分及名稱資格；公開 ID 已占用時產生新的待確認卡，原期限不延長。新帳戶同交易建立帳戶、LINE 綁定、唯一名稱與完成狀態，提交後建立 Firebase Auth 使用者。

「取消」關閉草稿，舊確認卡不得確認新草稿。有效期內重送原事件或再次按同一完成卡，可核對 UID 後重試 Auth，不能重複占名或建帳。舊版手動姓名／公開 ID 草稿須重新開始，不遷移既有資料。既有與推薦帳戶沿用原契約，不自動改名。

### 綁定與交互

[Group Binding](domain/group-binding/resource-group.ts)記錄渠道群組、資源定位、歸屬世代、能力起點及修訂。[能力表](domain/group-binding/capabilities.ts)列出各種資源可啟用的動作。[能力判定](domain/group-binding/active-line-capability.ts)核對事件是否落在有效窗口。[Human](../resource/application/commands/human/group-check-in.ts)解析簽到簽退目標並記錄結果。

### 個人期限提醒

來源期限訂閱由收件者與具名來源識別定位，固定來源歸屬世代／建立識別。Reminder delivery 是應用內收件的日期與已讀憑據，不是來源期限副本；重新安排日期即隱藏舊憑據。取消及來源失效使後續派送停止；重送不重設已讀。

[期限判定](domain/reminder/source-reminder.ts)以未結 Milestone 或活躍 Project Item 的 Date Field 為準。UTC 零時起到期，逾期仍符合，無效日期不觸發。有效訂閱下次檢查為嚴格晚於本次評估的下一個 UTC 零時。[跨日測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/domain/reminder/source-reminder.test.ts)

## Relationship · 領域模型

### 語意與所有權

Relationship 判定治理關係與有效角色。它不擁有來源文件、資料集合或命令交易；以下來源仍各自擁有事實和可提交的狀態。

| 語意        | 純模型／規則                                                                                                                                                        | 來源與一致性邊界                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Membership  | [membership](domain/relationship/membership.ts)                                                                                                                     | Account 版本化名冊與 Team；IAM 委派操作                                                                  |
| Ownership   | [ownership](domain/relationship/ownership.ts)、[名稱空間](domain/relationship/governance-namespace.ts)                                                              | Account 版本、直接 Owner 與最後有效 Owner；各資源來源保存當前 Owner                                      |
| Access      | [Account](domain/relationship/access-account.ts)、[帳戶與團隊入口](domain/relationship/access-directory.ts)、[Owner namespace](domain/relationship/access-owner.ts) | IAM／來源用例以當前可信 Principal 和來源快照決策                                                         |
| Role        | [role](domain/relationship/role.ts)                                                                                                                                 | Account 基礎權限與 Repository 直接／Team 角色指派                                                        |
| Permission  | [permission](domain/relationship/permission.ts)                                                                                                                     | 當前角色、Owner、企業資格及團隊世代。操作由 [Repository](../repository/domain/repository/access.ts) 決定 |
| Affiliation | [affiliation](domain/relationship/affiliation.ts)                                                                                                                   | Organization 版本及 Enterprise 端資格；解除歸附清理連結                                                  |
| Invitation  | [invitation](domain/relationship/invitation.ts)                                                                                                                     | IAM attempt、世代與期限；核銷和來源 Grant 同一交易                                                       |
| Hierarchy   | [Team](domain/relationship/hierarchy.ts)                                                                                                                            | Account 版本化 Team 與同組織父團隊                                                                       |

### 不變量

- [直接名冊異動](domain/relationship/ownership.ts)以單一 Enterprise 或 Organization 的原始名冊與直接指派判定。先求有效 Owner，再投影企業團隊帶來的成員。治理寫入不得採用合併後的有效名冊。
- 新增成員或接受邀請不得啟用失效 Owner 指派。若目標不在直接名冊但仍有指派，拒絕加入。有效 Owner 可先撤銷殘留指派，再依新版本加入。系統不自行修補歷史文件。
- 撤銷指派保留成員。移除成員同時清理其指派、公開名冊及團隊資格。轉移只改變直接指派，受讓者須已直接在籍。異動後至少保留一名有效 Owner。

- [帳戶入口](domain/relationship/access-directory.ts)核對本人與名冊證據。團隊入口要求本人同時在選定帳戶、團隊來源帳戶及團隊名冊內。查詢可額外限縮結果，不能以外部回呼取代任一資格判定。
- 有效 Owner = 直接名冊與直接 Owner 指派的交集；來源寫入須保留至少一位有效 Owner。
- 組織有效成員 = 直接名冊 ∪（企業名冊 ∩ 當前有效連結團隊成員）；不因此成為直接 Owner。
- Account 授權快照須攜帶來源 ID；只有目標組織的當前快照可貢獻組織成員、Owner、基礎或團隊授權。錯誤作用域的快照不可貢獻任何 Account 授權，獨立的直接角色與具名摘要仍依來源事實判定。
- Repository 有效角色取目前各授權來源的最高角色；摘要讀者不授予完整資源操作。封存依既有契約限制異動。
- 團隊父子關係限同一組織且無循環。Issue 父子與阻擋關係由 [Repository](../repository/domain/issue-relation-graph/README.md) 判定。
- 邀請的到期、撤銷、核銷與發行 attempt 不可由查詢或舊授權重建；來源核銷和 Grant 一起提交。
- 參與、工作指派、通知、歸屬、父子關係與邀請都不自行授予另一來源的讀寫權。

### 驗收

[存取及權限純模型驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/domain/relationship/can-read-repository.test.ts)核對外域快照、獨立直接角色、摘要讀權、有效團隊世代及失效階層；[本人讀取 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/domain/relationship/can-read-account.test.ts)核對身分邊界。

[Account 交易與治理](ports.md)、[IAM 資格及核銷](ports.md)、[Repository 來源與關係圖](../repository/ports.md)保有正式入口與交易證據。純模型使用 TypeScript Native AST/LSP 核對定義與引用，依專案 Oracles 規則探測反例；不以純模型驗證取代交易或平台驗收。

[治理關係總覽圖](README.md#diagram-overview)只表示語意分類，不決定 Aggregate、集合、Operation 或授權繼承關係。

### 團隊治理與成員身分公開性

[團隊可見性](https://docs.github.com/en/organizations/organizing-members-into-teams/changing-team-visibility)沿用 `visible`，缺值是 Secret。建立子團隊必須明示 Visible，且整條祖先鏈必須可見。已有父或子團隊時不可切為 Secret。舊資料讀取時忽略涉及 Secret 的父關係，後續寫入團隊名冊時保存修正，不會自動公開。描述由 Team 持有，本專案限制去除首尾空白後 512 個 UTF-16 單位，編輯時省略保留，空字串清除。

[維護者](https://docs.github.com/en/organizations/organizing-members-into-teams/assigning-the-team-maintainer-role-to-a-team-member)是組織團隊直接成員的角色。Owner 對現有成員使用 grant 加上 role 指派或降級。缺少 maintainers 代表沒有委派。每次依當前組織名冊、團隊成員和維護者子集共同驗證。維護者可增減本團隊成員及修改名稱、描述、可見性。角色指派、團隊階層及刪除仍由 Owner 管理。撤銷成員同步清除角色，Repository 獨立計算授權。

[成員身分公開性](https://docs.github.com/en/account-and-profile/how-tos/organization-membership/publicizing-or-hiding-organization-membership)以組織直接名冊的 publicMembers 子集保存，缺值預設 Private。由本人在 People 設定，移出直接名冊同步清除。只有公開的組織會出現在公開 Profile。Owner 取得管理名冊，其他直接成員僅能從組織名冊看到本人和公開身分。企業 Team 衍生資格不建立直接成員紀錄。此偏好不參與授權。所有異動使用既有帳戶版本比對，舊版本回傳衝突。

### 群組來源與治理分工

[Group Binding 的在席證據](domain/group-binding/group-evidence.ts) 判斷事件先後、十分鐘內的單次查證及離群。查證不授予資源權限。[群組綁定](domain/group-binding/resource-group.ts)核對 Owner 與資源世代，決定狀態與能力起點。重複設定保留原起點；重新啟用或重新授權後，事件時間必須同時達到兩個新門檻。核銷證明、關聯及異動紀錄須同一交易提交。解除後重新查證會建立新版本，不能延續舊政策。外部設定操作名稱與 Firestore 路徑保持不變。

## Scoped IAM constraints

### Agent constraints: Access

- **MUST** Apply the [Relationship model](model.md#語意與所有權) to current facts. Resolve write ownership and the observed Account version in IAM Application, never in Bootstrap.
- **MUST** Accept invitations and write grants in one transaction; after resend, verify an old attempt cannot accept the new invitation.
- **MUST** Use roster and Team from the same Account version for team eligibility transfers; commands retain Account version-conditional writes.

### Agent constraints: Channel binding and interaction

- **MUST** For binding or channel changes, check Bot, group, resource generation and actor separately and verify departure followed by replay. Shared binding checks use Owner, ownership generation, enabled state and presence. Pass evidence to [source use cases](ports.md#渠道綁定與交互) without granting resource access.
- **MUST** Establish each bindable type's source-owned eligibility, binding lifecycle and invalidation contract; reuse existing configuration transactions, operation contracts and UI only where those semantics are identical and the source capability is admitted. Account owns the current binding facts, not the bound resource's Grant or business capability. Keep provider identity and event time distinct from the source decision time; pass a consistent explicit decision time through the same attempt for lookup consumption and activation.
- **MUST NOT** List capabilities without source Operations in the matrix.

### Agent constraints: Account changes

- **MUST** Keep account removal checks and cleanup in the [same attempt](ports.md#account-操作契約與驗收). Verify failed preparation stages no writes. The Auth worker receives only committed deletion jobs.
- **MUST NOT** Infer management rights from directory rows or materialize inherited roster entries into direct membership.

- **MUST** Check the same account's version, direct Owners and membership intersection before organizational changes; verify concurrent changes involving the last Owner.
- **MUST** Trace credential exchange changes through LINE verification and Firebase issuance; test the same person across entry points and mapping conflicts. Check the actual viewer separately for profile reads.
- **MUST** Apply Relationship's affiliation and hierarchy rules to the current source snapshots; Account owns enterprise affiliation and link writes. Enforce eligibility and versions at both ends in the source transaction.

### Agent constraints: Personal reminders and announcement read receipts

- **MUST** Check the current authorized announcement version in the receipt transaction. Keep Repository Announcement and Discussion receipts distinct. [Ports](ports.md#個人提醒)
- **MUST** Evaluate source reminders against the current authorized source and UTC day in the subscription transaction. Preserve read state on same-date replay and suppress obsolete receipts after rescheduling.

### Agent constraints: Relationship

- **MUST** Keep identity, membership and role resolution in IAM. Repository owns Issue participation and repository actions. External consumers use registered IAM contracts.
- **MUST NOT** Treat membership, assignment, collaboration, affiliation, hierarchy, an invitation, or summary access as authorization to a different action or resource.
- **MUST** Evaluate effective Owner as direct assignment intersected with the current direct roster; never promote inherited membership into direct Owner.
- **MUST** Bind Account-derived access to the identity of the requested source account; reject foreign snapshots without discarding independent resource grants.
- **MUST** Evaluate Owner namespace entry separately from individual resource action eligibility; derive roles from current source facts and matching team incarnations.
- **MUST** Recompute roles after revocation, transfer, hierarchy or affiliation changes. Leave summary disclosure and archival restrictions to Repository.
- **MUST** Reject unauthorized or cyclic team hierarchy edges against the current Account version. Enterprise detachment clears enterprise team links.
- **MUST** Treat expired or mismatched invitation generations and attempts according to the invitation contract; source use cases retain atomic redemption and grant writes.
- **MUST NOT** Introduce storage, duplicate source facts, generic relationship CRUD, new Operation IDs, or independent writes through pure models.
- **MUST** Preserve existing source snapshots, transaction boundaries and public contracts. Verify affected callers, negative cases and replay through the owning source.

**Current · iam** — Keep entity identity, value equality and aggregate versions intact during path changes. [Target and transfer conditions](../responsibility-transfer.md) · [L2 review](../governance/AGENTS.md)
