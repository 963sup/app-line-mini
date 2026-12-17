# IAM 領域模型

**名稱空間與資源**

判定範圍 （Project 或 Repository 容器入口）→ 按 Account 當前名冊判定本人或組織成員；按 Account 當前名冊判定本人或組織成員 （管理）→ 須為有效 Owner；判定範圍 （Repository 個別資源）→ 依來源 Grant、基礎角色與 Team 有效版本推導資格；依來源 Grant、基礎角色與 Team 有效版本推導資格 → 來源交易提交前重查；依來源 Grant、基礎角色與 Team 有效版本推導資格 （Summary Grant）→ 只涵蓋摘要。

[名稱空間政策](../relationship/domain/relationship/access-owner.ts)

## 資格計算

[有效組織成員資格](../relationship/domain/relationship/membership.ts) = 直接名冊 ∪（企業名冊 ∩ 同企業當前連結團隊成員）。失去最後來源即失去組織基礎權限。單庫授權獨立判定，企業團隊不授予組織 Owner 或組織團隊身分。此規則採用 [GitHub Enterprise Teams](https://docs.github.com/en/enterprise-cloud@latest/admin/managing-accounts-and-repositories/managing-users-in-your-enterprise/create-enterprise-teams) 的免邀請與基礎權限行為。

組織成員依同一份名冊中直接加入的團隊，繼承同組織祖先團隊的儲存庫角色。授權世代須符合授權來源團隊，斷鏈或循環不產生繼承。繼承不授予祖先團隊成員資格。解除父子關係後，下次讀取依當前名冊重算，保留其他有效來源。[單庫、團隊清單與分頁驗收](../../../tests/integration/global-resource-pages.test.ts)

[有效權限](../relationship/domain/relationship/permission.ts)是純領域服務，輸入為 UID、來源庫及當前 Account 快照。owner、有效直接角色、組織基礎權限及相符世代的團隊授權可分別貢獻有效角色；公開標題與具名摘要另行判定。封存限制可異動的操作。結果可重算，不另存一份有效成員或有效角色清單。[有效 Owner](../relationship/domain/relationship/ownership.ts)要求同一帳戶上的直接 Owner 指派與直接名冊資格同時成立。

[資格異動](application/commands/membership/change-owner-eligibility.ts)以版本化名冊為邊界。團隊清單與名冊只呈現歸屬該帳戶的 Team。加入與移除團隊成員均須核對 Team 歸屬與 User 的直接名冊資格；交易核對帳戶版本且須能安全推進版本。任一受影響的連結組織無法更新時，整筆成員異動回傳衝突。Account 也可透過其 Owner 命令改變直接指派。兩條路徑作用於同一組事實。[成員命令](application/commands/membership/change-team-membership.ts)

[個人帳戶定位](../relationship/domain/relationship/access-account-entry.ts)核對 subject 與目標識別。[帳號及公開 Profile](../relationship/domain/relationship/access-account.ts)區分本人與已登入讀者。[進入 Team](../relationship/domain/relationship/access-team-entry.ts)須同時屬於選定帳戶、團隊歸屬帳戶及團隊。

## 邀請與核銷

- 接受具名邀請 → 存在且本人為受邀人？；存在且本人為受邀人？ （否）→ forbidden；存在且本人為受邀人？ （是）→ attempt 相符？。
- attempt 相符？ （否）→ conflict；attempt 相符？ （是）→ 當前狀態；當前狀態 （accepted）→ 回既有成功。
- 當前狀態 （非 pending）→ conflict；當前狀態 （pending）→ 發起權、歸屬世代、未封存且受邀帳戶存在？；發起權、歸屬世代、未封存且受邀帳戶存在？ （否）→ 記 failed 並回 conflict。
- 發起權、歸屬世代、未封存且受邀帳戶存在？ （是）→ Grant 寫入成功？；Grant 寫入成功？ （否）→ conflict；Grant 寫入成功？ （是）→ 記 accepted。

[邀請意圖](application/ports/in/grant/invitations.ts)共用 InvitationTarget（ownerId、選填 repositoryId）。ID 定位邀請，attempt 定位發行；再發行核對前次 attempt。清單用同一時刻，僅 pending 於 `now >= expiresAt` 讀為 expired，原紀錄不變。預覽不核銷；單次連結在同一交易重查發起權、世代、資源及接受者。具名核銷的 Grant 與 accepted 同交易，失敗不發權。[邀請模型](../relationship/domain/relationship/invitation.ts) · [核銷政策](application/commands/grant/access-invitation.ts)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

## 資格與授權寫入的分工

- **authorization** 由 Relationship 提供無狀態 Domain Service。Repository Role 及其來源是此次決策值；名冊、Team 世代、庫歸屬與封存狀態來自本次來源讀取。查權不產生可延用的授權事件。
- **membership** 的輸出 Port 只接受增減成員及移除直接 Owner 的意圖。相容動作 `revoke-owner` 映射為 Account 的 `remove`，IAM 不組裝替代名冊。[資格用例](application/commands/membership/change-owner-eligibility.ts) · [交易組裝](../../bootstrap/operations/iam/membership/change-owner-eligibility.server.ts)
- **存取邀請與核銷**的根是 AccessInvitation。目標 Scope 和 Attempt 定位一次發行，逾期是依時間判斷的狀態。Relationship 定義邀請純模型；IAM 管理邀請紀錄與核銷生命週期。Repository 持有具名摘要讀權與個人直接角色，Account 持有成員事實。核銷、寫入資格及記錄結果共用交易；獨立提交 accepted 會使拒絕與成功紀錄矛盾。

**Repository 角色與優先順序。** Relationship 的[角色值](../relationship/domain/relationship/role.ts)供[授權評估](../relationship/domain/relationship/permission.ts)與公開驗證使用。[Repository 角色接點](../repository/contracts/repository-role.ts)由[授權輸入](../repository/contracts/operations/access/manage-access.input.ts)和[寫入 Port](../repository/application/ports/out/access/manage-access.ts)共用。

**團隊資格轉移。** [團隊資格規則](../relationship/domain/relationship/membership.ts)從名冊與 Team 快照計算指派；Application 先確認管理資格及帳戶版本，再提交完整團隊清單。這個快照是本次決策輸入，Account 仍是團隊結構與名冊的唯一來源。

對同一來源交易，以同一份 Repository 與 Account 事實分別評估完整庫讀權和有效 Owner 資格。具名用例再套用所需權限，直接庫角色或摘要讀權不會變成有效 Owner。
