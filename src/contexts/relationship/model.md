# Relationship · 領域模型

## 語意與所有權

Relationship 是唯一的純模型實作位置。它不擁有來源文件、資料集合或命令交易；以下來源仍各自擁有事實和可提交的狀態。

| 語意 | 純模型／規則 | 來源與一致性邊界 |
| --- | --- | --- |
| Membership | [membership](domain/relationship/membership.ts) | Account 版本化名冊與 Team；IAM 委派操作 |
| Ownership | [ownership](domain/relationship/ownership.ts)、[名稱空間](domain/relationship/governance-namespace.ts) | Account 版本、直接 Owner 與最後有效 Owner；各資源來源保存當前 Owner |
| Collaboration | [collaboration](domain/relationship/collaboration.ts) | Repository Issue 作者、指派與留言；來源事件與收件匣獨立 |
| Access | [Account](domain/relationship/access-account.ts)、[入口](domain/relationship/access-account-entry.ts)、[Team](domain/relationship/access-team-entry.ts)、[Owner namespace](domain/relationship/access-owner.ts) | IAM／來源用例以當前可信 Principal 和來源快照決策 |
| Role | [role](domain/relationship/role.ts) | Account 基礎權限與 Repository 直接／Team 角色指派 |
| Permission | [permission](domain/relationship/permission.ts) | 當前角色、Owner、來源狀態及團隊世代；摘要不授予完整讀權 |
| Affiliation | [affiliation](domain/relationship/affiliation.ts) | Organization 版本及 Enterprise 端資格；解除歸附清理連結 |
| Invitation | [invitation](domain/relationship/invitation.ts) | IAM attempt、世代與期限；核銷和來源 Grant 同一交易 |
| Assignment | [assignment](domain/relationship/assignment.ts) | Repository 目前 Issue 指派；用例另驗指派資格 |
| Hierarchy | [Team](domain/relationship/hierarchy.ts)、[Issue](domain/relationship/issue-hierarchy.ts) | Account 版本化 Team；Repository 同類關係圖與兩端授權 |

## 不變量

- 有效 Owner = 直接名冊與直接 Owner 指派的交集；來源寫入須保留至少一位有效 Owner。
- 組織有效成員 = 直接名冊 ∪（企業名冊 ∩ 當前有效連結團隊成員）；不因此成為直接 Owner。
- Account 授權快照須攜帶來源 ID；只有目標組織的當前快照可貢獻組織成員、Owner、基礎或團隊授權。錯誤作用域的快照不可貢獻任何 Account 授權，獨立的直接角色與具名摘要仍依來源事實判定。
- Repository 有效角色取目前各授權來源的最高角色；摘要讀者不授予完整資源操作。封存依既有契約限制異動。
- 團隊父子關係限同一組織且無循環。Issue 關係圖按關係種類檢查循環，父子另受唯一父項、深度與廣度限制。
- 邀請的到期、撤銷、核銷與發行 attempt 不可由查詢或舊授權重建；來源核銷和 Grant 一起提交。
- 參與、工作指派、通知、歸屬、父子關係與邀請都不自行授予另一來源的讀寫權。

## 驗收

[存取及權限純模型驗收](tests/domain/relationship/can-read-repository.test.ts)核對外域快照、獨立直接角色、摘要讀權、有效團隊世代及失效階層；[本人讀取](tests/domain/relationship/can-read-account.test.ts)核對身分邊界。

[Account 交易與治理](../account/ports.md)、[IAM 資格及核銷](../iam/ports.md)、[Repository 來源與關係圖](../repository/ports.md)保有正式入口與交易證據。純模型使用 TypeScript Native AST/LSP 核對定義與引用，依專案 Oracles 規則探測反例；不以純模型驗證取代交易或平台驗收。

[十類關係總覽圖](README.md#diagram-overview)只表示語意分類，不表示十個 Aggregate、集合、Operation 或授權繼承關係。
