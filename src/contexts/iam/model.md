# IAM 領域模型

## 資格計算

[有效權限](domain/authorization/can-read-repository.ts)是純領域服務，輸入為 UID、來源庫及當前 Account 快照。owner、有效直接角色、組織基礎權限及相符世代的團隊授權可分別貢獻有效角色；公開標題與具名摘要另行判定。封存限制可異動的操作。結果可重算，不另存一份有效成員或有效角色清單。[有效 Owner](domain/authorization/effective-owner.ts)要求同一帳戶上直接指派與成員資格同時成立。

[資格異動](domain/membership/owner-eligibility.ts)以版本化名冊為邊界。團隊加入要求指定 Team 屬於該帳戶、User 已是成員；交易對帳戶版本做條件更新。Account 也可透過其 Owner 命令改變直接指派。兩條路徑作用於同一組事實。[成員命令](application/commands/membership/change-team-membership.ts)

[個人帳戶定位](domain/authorization/can-enter-account.ts)核對 subject 與目標識別。[帳號及公開 Profile](domain/authorization/can-read-account.ts)區分本人與已登入讀者。[進入 Team](domain/authorization/can-enter-team.ts)須同時屬於選定帳戶、團隊歸屬帳戶及團隊。

## 邀請與核銷

AccessInvitation 的實體識別及 attempt 區分邀請與一次發行；目標值由 ownerId 及選填 repositoryId 構成。pending 可轉 accepted、revoked 或 failed；期限屆滿時讀為 expired。重新發行須核對前次 attempt。核銷單次連結時在同一交易重查發起權限、歸屬世代、資源狀態與接受者，授權成功後才記 accepted。展開預覽不核銷；相同接受者可重讀先前結果。發起人失權等情況可記錄失敗原因，但不得發放權限。[邀請模型](domain/grant/access-invitation.ts) · [核銷政策](application/commands/grant/access-invitation.ts)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)
