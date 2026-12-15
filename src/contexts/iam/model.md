# IAM 領域模型

**名稱空間與資源。** [名稱空間政策](domain/authorization/effective-owner.ts)依 Account 當前名冊判定本人或組織成員，管理須為有效 Owner。這項判定供 Project 與 Repository 容器入口使用。Repository 個別資源仍從來源 Grant、基礎角色及 Team 的有效版本推導資格。提交前由來源交易重查，Summary Grant 的資格只覆蓋摘要。

## 資格計算

[有效組織成員資格](domain/authorization/effective-owner.ts)取直接名冊與當前企業連結團隊成員的聯集。後者須同時在企業名冊及該企業所屬團隊中。任一來源成立即可取得組織基礎權限，移除最後來源後失效，獨立的單庫授權仍依原規則判斷。企業團隊不授予組織 Owner 或組織團隊身分。此規則採用 [GitHub Enterprise Teams](https://docs.github.com/en/enterprise-cloud@latest/admin/managing-accounts-and-repositories/managing-users-in-your-enterprise/create-enterprise-teams) 的免邀請與基礎權限行為。

組織成員依同一份名冊中直接加入的團隊，繼承同組織祖先團隊的儲存庫角色。授權世代須符合授權來源團隊，斷鏈或循環不產生繼承。繼承不授予祖先團隊成員資格。解除父子關係後，下次讀取依當前名冊重算，保留其他有效來源。[單庫、團隊清單與分頁驗收](../../../tests/integration/global-resource-pages.test.ts)

純領域服務 [`effectiveRepositoryPermission`](domain/authorization/repository-permission.ts) 依 UID、來源庫及當前 Account 快照計算有效權限，回傳 `EffectiveRepositoryPermission`。owner、有效直接角色、組織基礎權限及相符世代的團隊授權可分別貢獻有效角色；公開標題與具名摘要另行判定。例如，封存後 Write 角色仍保留，但 `canWrite` 為 `false`。結果可重算，不另存一份有效成員或有效角色清單。[有效 Owner](domain/authorization/effective-owner.ts)要求同一帳戶上的直接 Owner 指派與直接名冊資格同時成立。

[資格異動](domain/membership/owner-eligibility.ts)以版本化名冊為邊界。團隊清單與名冊只呈現歸屬該帳戶的 Team。加入與移除團隊成員均須核對 Team 歸屬與 User 的直接名冊資格；交易對帳戶版本做條件更新。Account 也可透過其 Owner 命令改變直接指派。兩條路徑作用於同一組事實。[成員命令](application/commands/membership/change-team-membership.ts)

[個人帳戶定位](domain/authorization/can-enter-account.ts)核對 subject 與目標識別。[帳號及公開 Profile](domain/authorization/can-read-account.ts)區分本人與已登入讀者。[進入 Team](domain/authorization/can-enter-team.ts)須同時屬於選定帳戶、團隊歸屬帳戶及團隊。

## 邀請與核銷

AccessInvitation 的實體識別及 attempt 區分邀請與一次發行；目標值由 ownerId 及選填 repositoryId 構成。只有 pending 在 `now >= expiresAt` 時讀為 expired。accepted、revoked 和 failed 保留原狀態。重新發行須核對前次 attempt。核銷單次連結時在同一交易重查發起權限、歸屬世代、資源狀態與接受者，授權成功後才記 accepted。展開預覽不核銷；相同接受者可重讀先前結果。

接受具名邀請時，非受邀人收到 `forbidden`。受邀人提供的 `attempt` 不符或邀請已過期時回傳 `conflict`，以上情況均不改寫邀請。受邀人以正確 attempt 接受有效期內的 pending 邀請時，若發起人已失權、資源已封存、歸屬世代不符或受邀帳戶已不存在，則將邀請記為 `failed` 並回傳 `conflict`。上述情況均不發放權限。[邀請模型](domain/access-invitation/access-invitation.ts) · [核銷政策](application/commands/grant/access-invitation.ts)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

## 資格與授權寫入的分工

- **authorization** 是無狀態 Domain Service。Repository Role 及其來源是此次決策值；名冊、Team 世代、庫歸屬與封存狀態來自本次來源讀取。查權不產生可延用的授權事件。
- **membership** 的 Eligibility 與 Account 的 OwnershipFacts 都含 members、directOwners。前者是提出資格異動所需的輸入，後者是必須維持有效 Owner 的來源事實。兩者透過注入的條件寫入對接；維持 Account 單一名冊，避免跨域共用可變實體。[資格用例](application/commands/membership/change-owner-eligibility.ts) · [交易組裝](../../bootstrap/operations/iam/membership/change-owner-eligibility.server.ts)
- **存取邀請與核銷**的根是 AccessInvitation。目標 Scope 和 Attempt 定位一次發行，逾期是依時間判斷的狀態。此模組管理邀請生命週期。Repository 持有具名摘要讀權與個人直接角色，Account 持有成員事實。核銷、寫入資格及記錄結果共用交易；獨立提交 accepted 會使拒絕與成功紀錄矛盾。

**Repository 角色與優先順序。** IAM 的[角色值](domain/authorization/repository-role.ts)供[授權評估](domain/authorization/repository-permission.ts)與公開驗證使用。[Repository 角色接點](../repository/contracts/repository-role.ts)由[授權輸入](../repository/contracts/operations/access/manage-access.input.ts)和[寫入 Port](../repository/application/ports/out/access/manage-access.ts)共用。

**團隊資格轉移。** [團隊資格規則](domain/membership/team-membership.ts)從名冊與 Team 快照計算指派；Application 先確認管理資格及帳戶版本，再提交完整團隊清單。這個快照是本次決策輸入，Account 仍是團隊結構與名冊的唯一來源。

對同一來源交易，以同一份 Repository 與 Account 事實分別評估完整庫讀權和有效 Owner 資格。具名用例再套用所需權限，直接庫角色或摘要讀權不會變成有效 Owner。
