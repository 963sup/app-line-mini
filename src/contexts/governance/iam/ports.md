# IAM 操作、契約與驗收

## 邊界決策與拒絕語意

| 操作語意     | 所需依據               | 成立結果         | 拒絕或重送             |
| ------------ | ---------------------- | ---------------- | ---------------------- |
| 接受邀請     | 受邀者、邀請、當前歸屬 | 核銷與資格成立   | 撤回或失效不可部分授予 |
| 查詢資格     | 主體、範圍、操作       | 限定作用域的結果 | 證據不足不得放行       |
| 來源操作重驗 | 來源要求的身分及世代   | 有效資格         | 改變世代後拒絕舊依據   |

表內為契約語意索引。下列具名操作保留發布識別、方向和相容格式。外部依賴由[章程](CONTEXT.md)指定來源。驗收以來源重讀、授權失效與重送後效果為準。

## 操作追溯與驗收

[Account 操作、契約與驗收](#account-操作契約與驗收) · [Relationship · 公開契約](#relationship--公開契約)

[寫入所有者資格](../organization/application/services/ownership/ownership.ts)只接受當前名冊中的直接 Owner，並交回帳戶版本供寫入重驗。個人資源沿用本人身分。[撤權與版本測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/application/ownership/manage-owners.test.ts)

邀請查詢與核銷共用發起資格 （查詢）→ 單一唯讀快照判定收件、治理範圍與外部協作者；邀請查詢與核銷共用發起資格 （寫入）→ 交易重讀資格與世代；交易重讀資格與世代 （成員異動）→ 組裝注入 Account 版本化名冊服務；Firestore Adapter → 僅負責邀請鍵、查詢、保存當前與歷次紀錄。

| Operation                                                                                                                                                                   | Invariant                                                                                                                               | Oracle                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| iam.invitation.send、iam.invitation.createLink、iam.invitation.revoke                                                                                                       | 發行與撤銷核對資格及 attempt。具名庫角色透過 [Repository 埠](application/ports/out/grant/invitation-repositories.ts) 驗證，發行不授權。 | [IAM-MGT-01](../../../../docs/oracles/iam/invitation-management.md)                                |
| iam.invitation.previewLink、iam.invitation.redeemLink、iam.invitation.accept                                                                                                | 預覽唯讀。授權及收據原子提交，重送只確認結果。連結暫時查無權限時保留待處理，核銷觀察到封存或世代失配時記錄失敗。                        | [IAM-RED-01 至 07](../../../../docs/oracles/iam/invitation-redemption.md)                          |
| account.enterprise.create、account.enterpriseAffiliation.attach、account.enterpriseAffiliation.detach、account.enterpriseTeamLink.create、account.enterpriseTeamLink.delete | 歸附與連結世代由組織持有。既有雙方均須驗證 Owner 與版本。                                                                               | [IAM-AFF-01](../../../../docs/oracles/organization/affiliation.md) 驗證狀態與世代，雙端交易另以模擬器驗證。 |

[版本化名冊服務](../organization/application/services/ownership/ownership.ts) · [邀請查詢](application/queries/grant/read-invitations.ts) · [發起資格](application/services/grant/invitation-authority.ts) · [邀請與核銷](model.md#邀請與核銷) · [邀請出站契約](application/ports/out/grant/invitation-repositories.ts) · [名冊查詢](../organization/application/queries/membership/read-members.ts)

| 能力與用例            | 操作者、資源、授權及狀態效果                                                                                 | 模型／用例、入口或 Port                                                                                                                                                                                                     | Adapter／組裝與驗收                                                                                                                                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 邀請及一次性分享      | 管理者發出邀請，接收者接受；當前發起資格、目標世代與 attempt 須相符。核銷與 grant 原子提交。                 | [access-invitation](application/commands/grant/access-invitation.ts) · [命令契約](contracts/operations/invitation/manage-invitation.contract.ts) · [查詢契約](contracts/operations/invitation/read-invitations.contract.ts) | [接線](../../../bootstrap/dependencies/iam/firestore/invitations.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/access-invitations.test.ts)    |
| 管理成員及 Owner 資格 | 有效 Owner 新增或移除成員／撤直接 Owner；版本競爭或移除最後有效 Owner 時保留原名冊。                         | [change-owner-eligibility](../organization/application/commands/membership/change-owner-eligibility.ts) · [契約](../organization/contracts/operations/membership/change-owner-eligibility.input.ts)                                                         | [接線](../../../bootstrap/operations/iam/membership/change-owner-eligibility.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/ownership.test.ts) |
| 團隊成員及可見名冊    | 管理者只可將現有成員加入同帳戶的 Team。預期版本失效回 conflict，查閱以有效治理範圍為準。                     | [change-team-membership](../organization/application/commands/membership/change-team-membership.ts) · [契約](../organization/application/ports/out/membership/change-team-membership.ts)                                                                    | [接線](../../../bootstrap/operations/account/teams.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/team-membership.test.ts)                     |
| 推導有效角色與來源    | 來源用例以實際 UID、庫、角色及團隊世代求有效權限。撤銷直接讀者後，不應藉舊網址讀取私有摘要。查詢無成功事件。 | [resolveRepositoryRole](contracts/index.ts) · [來源權限契約](../../collaboration/repository/contracts/repository-permission.ts)                                                                                                              | [接線](../../../bootstrap/operations/repository/access.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-named-access.test.ts)         |

[模型與一致性邊界](model.md) · [對外操作清冊](../../../../docs/development/operations.md)

**跨模組並行驗收。** Account 移轉 Owner 與 IAM 移除成員若使用同一舊版本，兩者須經同一名冊條件寫入。另一條用例驗證兩名登入者同時核銷單次分享連結時，成功方的來源資格與 accepted 紀錄一致。

**模組接線。** [團隊治理](../organization/application/commands/team/manage-teams.ts)在委派結構轉移前先核對目標帳戶身分、權限與版次，涉及歸附時另核對指定企業。治理清單和團隊名稱均不得由同版本的錯置快照提供。[驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/application/team/manage-teams.test.ts)

團隊成員與邀請流程只接受來源帳戶 ID 與請求相同的名冊。同版異帳戶不可用於列名冊、判定邀請權、分類外部協作者或核銷入會。[邀請與入會驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/application/ownership/manage-owners.test.ts) · [團隊成員驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/application/membership/change-team-membership.test.ts)

團隊成員命令向 `TeamMembershipStore` 讀取同版名冊與團隊後呼叫[純資格轉移](../organization/domain/membership/membership.ts)。Port 的版本條件決定是否可提交，授權政策依同一份來源資料判定。

## Account 操作、契約與驗收

名冊與名稱由 [Organization](../organization/ports.md) 維護，個人發布由 [Gist](../../collaboration/gist/ports.md) 維護。IAM 核對身分及邀請資格。

[LINE 憑證交換](application/commands/identity/exchange-line-credential.ts)先驗證憑證，僅未綁定者可依明示推薦註冊，發證前再查當前帳戶。[對話註冊](application/commands/identity/register-line-chat.ts)在同一次重試沿用候選識別，提交後才呼叫身分供應商。

分開驗證本人與他人查詢 → Profile 組織狀態另須雙方仍同屬組織；分開驗證本人與他人查詢 → 私人摘要、贊助連結及個人片段各依可見性判定；刪除組織 （存在依賴）→ 不得提交；外部 Auth 清理 → 按 UID 工作重試，重送建帳不能恢復已刪綁定。

[個人檔案入口](../../../routes/api/handlers/iam/profile/user-profile.http.server.ts) → [Profile 用例](application/commands/profile/change-user-profile.ts) → [移除用例](application/commands/identity/delete-firebase-identity.ts)。先查名冊與 Project、Repository 歸屬，再準備跨域清理。同一交易只在準備齊備後寫入並登記 Auth 刪除工作。[失敗驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/application/profile/manage-profile.test.ts) · [刪除及回滾 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/resource-lifecycle.test.ts)

| 能力與用例           | 操作者、資源、授權及狀態效果                                                                    | 模型／用例、入口或 Port                                                                                                                                                | Adapter／組裝與驗收                                                                                                                                                                                                                                                                                          |
| -------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 身分交換、註冊與移除 | 登入者須出示對應 Channel 的有效憑證；註冊時主綁定必須一致。刪除後清理工作可重啟，舊憑證須失效。 | [exchange-line-credential](application/commands/identity/exchange-line-credential.ts) · [契約](../../../bootstrap/operations/line-identity/line-firebase-token.server.ts) | [接線](../../../infrastructure/persistence/iam/firestore/line-identity.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/firebase/line-identity.spec.ts)                                                                                   |
| Profile 與追蹤       | 本人更改公開資料或設定對另一名可見使用者的追蹤，重讀以當前觀看者決定可見關係。                  | [set-follow](application/commands/follow/set-follow.ts) · [契約](contracts/operations/follow/set-follow.contract.ts)                                                   | [接線](../../../infrastructure/persistence/iam/firestore/follow.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/integration/follow/set-follow.test.ts)                                                                  |
| Sponsors             | 本人或有效組織 Owner 刊登、下架外部連結。收藏依目前刊登狀態解析。                               | [sponsors](../../../bootstrap/operations/account/sponsors/sponsors.server.ts) · [契約](contracts/operations/sponsors/sponsors.contract.ts)                                | [接線](../../../infrastructure/persistence/iam/firestore/sponsors.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/account-gists-sponsors.test.ts)                                                                            |
| 個人成就             | 可信事件訂閱者按 Issue 關閉原因與操作者判定首次成就。重送保留首次結果。                         | [evaluate-issue-achievement](application/commands/achievement/evaluate-issue-achievement.ts) · [契約](../../collaboration/repository/contracts/index.ts)                                | [訂閱接線](../../../bootstrap/operations/account/collaboration.server.ts) · [徽章寫入](../../../infrastructure/persistence/iam/firestore/achievement.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/issue-achievement.test.ts) |

[模型與一致性邊界](model.md) · [對外操作清冊](../../../../docs/development/operations.md)

<a id="username-設定"></a>

**贊助頁交易驗收。** `sponsorsForActor` 呼叫 [Account 用例](application/commands/sponsors/manage-sponsors.ts)，由 [Port](application/ports/out/sponsors/sponsor-pages.ts) 的 Adapter 在同一交易提供最新名冊、刊登與收藏狀態。既有整合案例覆蓋組織所有權和下架；另驗證已有 99 筆收藏時並行收藏兩個不同目標，最多一筆新增。[入口](../../../bootstrap/operations/account/sponsors/sponsors.server.ts) · [現有驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/account-gists-sponsors.test.ts)

**模組接線。** 治理讀取 Port 提供具名 Enterprise／Organization 模型，個人讀取提供 User；公開目錄及 IAM 只消費所需事實。既有 Firestore 識別和文件形狀不變。[治理模型](../organization/domain/account/governed-account.ts) · [來源 Adapter](../../../infrastructure/persistence/organization/firestore/ownership.server.ts) · [類別及不變量驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/domain/ownership/direct-owners.test.ts) · [交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/ownership.test.ts)。管理歸附時，由[組織與團隊命令](../organization/application/commands/team/manage-teams.ts)查兩側帳戶、各自管理資格與版本。[條件寫入 Port](../organization/application/ports/out/team/manage-teams.ts)交付來源作用域及版本；[領域規則](../organization/domain/structure/affiliation.ts)產生組織 Patch。解除歸附與清除 Team Link 共用交易。

來源查詢與授權由 Bootstrap 在綁定交易中組裝。 [群組綁定契約](../../../../docs/design/line/group/interaction.md)

<a id="合成企業審核試點"></a>
<a id="帳戶公開網址"></a>

`account.profile.setFollow` 在寫入前核對觀看者及追蹤目標。組織別名與追蹤的額外回呼只能拒絕。見[回呼權限回歸測試](../../../../tests/properties/iam-access.test.ts)。

### 渠道綁定與交互

| 能力與用例   | 操作者、資源、授權及狀態效果                                                                       | 模型／用例、入口或 Port                                                                                                        | Adapter／組裝與驗收                                                                                                                                                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 管理群組綁定 | 具來源管理權的操作者用已驗簽事件產生的查核憑據選定資源、群組及能力。能力起點與綁定版本限制舊事件。 | [manage-line-group](application/commands/ownership/manage-line-group.ts) · [契約](contracts/operations/group-binding.input.ts) | [接線](../../../infrastructure/persistence/iam/firestore/line-group-bindings.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-interaction.test.ts) |

[群組證據](domain/group-binding/group-evidence.ts)只接受較新的觀測，重送不得重開已核銷的憑據或回退離群時間。有效綁定查核供對話模組取得當前群組及在席。Repository 群組派送需要綁定識別、能力時點及在席證據，Group Binding 持有綁定設定及操作者。[狀態轉換](domain/group-binding/resource-group.ts)決定有效變更，無變更時不更新版本或記錄。啟用、停用與能力窗口由[入口測試](../../../../tests/properties/line-operations.test.ts)驗證。群組管理作用域查詢提供管理資格與資源世代。入口沿用群組設定與已驗簽 Webhook。[綁定查核](application/queries/ownership/find-present-group-binding.ts)

### 個人提醒

[來源期限提醒](application/commands/reminder/manage-source-reminder.ts) 提供讀取、訂閱、取消、清單及已讀；Account 在同一交易重驗來源資格、判斷 UTC 期限並提交應用內收據。[契約](contracts/operations/reminder/source-reminder.contract.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/source-reminder.test.ts)

[公告已讀](application/commands/read-receipt/mark-announcement-read.ts)在來源讀取的交易內核對當前版本後記錄。Discussion 同時比對歸屬世代，[拒絕、重送與部分失敗驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/application/reminder/delivery.test.ts)。沿用 [既有收據鍵](../../../infrastructure/persistence/repository/firestore/announcement-read.server.ts)，Content 公告與 Discussion 公告按種類隔離。`notificationThreads` 的實體集合由 Repository Adapter 維護，Account 負責個人已讀規則。

<a id="帳戶所有權與交易"></a>
<a id="帳戶可見性"></a>

## Relationship · 公開契約

[contracts/index.ts](contracts/index.ts) 提供純關係型別及具名規則。已登記的外部 Context 透過 IAM 契約消費，不複製實作。

團隊階層由 IAM 判定。Issue 關係異動使用 IAM 的有效資格，由 [Repository 關係圖](../../collaboration/repository/domain/issue-relation-graph/README.md) 判定邊是否合法。純 Relationship 模型不提供 I/O Port、Operation、持久化 Adapter 或通用 Graph 查詢。Account 授權快照以實際來源 ID 綁定目標，版本只在同一來源內比較；不可用呼叫參數補造來源身分。授權、資料披露、版本重驗、事件與提交由各來源用例完成。

[直接跨域登記](../../context-mapping.json) · [模型與驗收](model.md)

來源用例取得當前事實後呼叫純契約，再依來源資格披露或提交；拒絕不產生成功異動。IAM 核銷與 Grant 必須共同提交。參見[唯一總覽圖與權限驗收](README.md#diagram-overview)。

## Private chat ownership

An active LINE principal issues a five-minute challenge. A private Telegram update presents it once to the configured bot. A second code must return to the same signed LINE principal within the original deadline. Account owns both the subject and bot/chat keys in accountChatLinks. Concurrent owners cannot confirm the same chat. Unlinking or account removal clears the reverse key. An expired pending key is reclaimable without allowing its previous owner to delete a newer mapping.

The private check-in preference stores the selected link generation. Rebinding does not refresh consent. A stale enable event cannot revive a revoked destination. Verify with the [cross-channel flow (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-review.test.ts) and [concurrent pairing test (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/telegram-receipts.test.ts).

<a id="直接名冊與存取決策"></a>
<a id="目錄讀取與資格判定"></a>

**Current · iam** — Keep published IDs stable. Translate external facts at the consuming port and retain transaction scope. [Target and transfer conditions](../../responsibility-transfer.md) · [L2 review](../AGENTS.md)
