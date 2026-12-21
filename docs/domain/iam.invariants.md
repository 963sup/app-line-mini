# 身分、資格與邀請 · 不變量與驗收

驗收反例：切換帳戶後重送舊邀請，不得把資格交給新主體。

[模組清冊](README.md) · [領域模型](iam.model.md) · [不變量](iam.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

<a id="rules"></a>

## 決策條件

### Boundary review

- **MUST** Classify a change by the principal, relationship or eligibility it establishes. Apply the [IAM domain decisions](#domain-rules) when another Context consumes these facts.
- **MUST NOT** Treat every relationship as an IAM relationship. A work dependency, equipment reservation or planning link has its own source rules.
- **SHOULD** Challenge an ambiguous rule by holding the principal and grants constant while changing the target's business state. A rejection caused only by the target lifecycle belongs to its source.
- **MUST** Test the same principal under two scopes and distinguish revocation of one grant from loss of all eligibility.

- **MUST** Organization owns accounts and rosters. Channel owns group binding and endpoint verification. Access coordinates invitations and current eligibility. Supply current identity and eligibility to the source use case. Leave Project planning rights, Repository grants and Resource transitions with their owners. Verify withdrawal before commit and on replay. [Charter](iam.model.md#scope) · [Ports](#ports)

### Scoped IAM governance

- **MUST** Apply [Access constraints](iam.model.md#model-20) to relevant source decisions and consumers regardless of edit location.
- **MUST** Apply [Channel binding and interaction constraints](iam.model.md#model-21) to relevant source decisions and consumers regardless of edit location.
- **MUST** Apply [Account changes constraints](iam.model.md#model-22) to relevant source decisions and consumers regardless of edit location.
- **MUST** Apply [Personal reminders and announcement read receipts constraints](iam.model.md#model-23) to relevant source decisions and consumers regardless of edit location.
- **MUST** Apply [Relationship constraints](iam.model.md#model-24) to relevant source decisions and consumers regardless of edit location.

### L3 authority review

- **MUST** Apply [Governance](../../src/contexts/governance/AGENTS.md) alongside the current charter. Principal and grant decisions remain separate from roster and binding transitions.
- **MUST NOT** Treat a valid login as permission to mutate a resource.
- **SHOULD** Compare owner generation, invitation acceptance and pairing revision independently.

<a id="ports"></a>

## 契約與驗收

### 邊界決策與拒絕語意

| 操作語意     | 所需依據               | 成立結果         | 拒絕或重送             |
| ------------ | ---------------------- | ---------------- | ---------------------- |
| 接受邀請     | 受邀者、邀請、當前歸屬 | 核銷與資格成立   | 撤回或失效不可部分授予 |
| 查詢資格     | 主體、範圍、操作       | 限定作用域的結果 | 證據不足不得放行       |
| 來源操作重驗 | 來源要求的身分及世代   | 有效資格         | 改變世代後拒絕舊依據   |

表內為契約語意索引。下列具名操作保留發布識別、方向和相容格式。外部依賴由[章程](iam.model.md#scope)指定來源。驗收以來源重讀、授權失效與重送後效果為準。

### 操作追溯與驗收

[寫入所有者資格](../../src/contexts/governance/application/organization-ownership.service.ts)只接受當前名冊中的直接 Owner，並交回帳戶版本供寫入重驗。個人資源沿用本人身分。

邀請查詢與核銷共用發起資格 （查詢）→ 單一唯讀快照判定收件、治理範圍與外部協作者；邀請查詢與核銷共用發起資格 （寫入）→ 交易重讀資格與世代；交易重讀資格與世代 （成員異動）→ 組裝注入 Account 版本化名冊服務；Firestore Adapter → 僅負責邀請鍵、查詢、保存當前與歷次紀錄。

| Operation                                                                                                                                                                   | Invariant                                                                                                                                                             | Oracle                                                                                                                                                                                                                                                                                               |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| iam.invitation.send、iam.invitation.createLink、iam.invitation.revoke                                                                                                       | 發行與撤銷核對資格及 attempt。具名庫角色透過 [Repository 埠](../../src/contexts/governance/ports/outbound/iam-invitation-repositories.out-port.ts) 驗證，發行不授權。 | [IAM-MGT-01](../oracles/iam/invitation-management.md)                                                                                                                                                                                                                                                |
| iam.invitation.previewLink、iam.invitation.redeemLink、iam.invitation.accept                                                                                                | 預覽唯讀。授權及收據原子提交，重送只確認結果。連結暫時查無權限時保留待處理，核銷觀察到封存或世代失配時記錄失敗。                                                      | [IAM-RED-01 至 07](../oracles/iam/invitation-redemption.md)                                                                                                                                                                                                                                          |
| account.enterprise.create、account.enterpriseAffiliation.attach、account.enterpriseAffiliation.detach、account.enterpriseTeamLink.create、account.enterpriseTeamLink.delete | 歸附與連結世代由組織持有。既有雙方均須驗證 Owner 與版本。                                                                                                             | [IAM-AFF-01](../oracles/organization/affiliation.md) 驗證狀態與世代，雙端交易另以模擬器驗證。                                                                                                                                                                                                        |
| 能力與用例                                                                                                                                                                  | 操作者、資源、授權及狀態效果                                                                                                                                          | 模型／用例、入口或 Port                                                                                                                                                                                                                                                                              | Adapter／組裝與驗收                                                              |
| 邀請及一次性分享                                                                                                                                                            | 管理者發出邀請，接收者接受；當前發起資格、目標世代與 attempt 須相符。核銷與 grant 原子提交。                                                                          | [access-invitation](../../src/contexts/governance/application/iam-access-invitation.command.ts) · [命令契約](../../src/contexts/governance/contracts/iam-invitation-manage-invitation.contract.ts) · [查詢契約](../../src/contexts/governance/contracts/iam-invitation-read-invitations.contract.ts) | [接線](../../src/bootstrap/dependencies/iam/firestore/iam-invitations.server.ts) |
| 管理成員及 Owner 資格                                                                                                                                                       | 有效 Owner 新增或移除成員／撤直接 Owner；版本競爭或移除最後有效 Owner 時保留原名冊。                                                                                  | [change-owner-eligibility](../../src/contexts/governance/application/organization-change-owner-eligibility.command.ts) · [契約](../../src/contexts/governance/contracts/organization-change-owner-eligibility-input.schema.ts)                                                                       | [接線](../../src/bootstrap/operations/iam/membership/iam-membership.server.ts)   |
| 團隊成員及可見名冊                                                                                                                                                          | 管理者只可將現有成員加入同帳戶的 Team。預期版本失效回 conflict，查閱以有效治理範圍為準。                                                                              | [change-team-membership](../../src/contexts/governance/application/organization-change-team-membership.command.ts) · [契約](../../src/contexts/governance/ports/outbound/organization-change-team-membership.out-port.ts)                                                                            | [接線](../../src/bootstrap/operations/account/account-teams.server.ts)           |
| 推導有效角色與來源                                                                                                                                                          | 來源用例以實際 UID、庫、角色及團隊世代求有效權限。撤銷直接讀者後，不應藉舊網址讀取私有摘要。查詢無成功事件。                                                          | [resolveRepositoryRole](../../src/contexts/governance/contracts/iam-public.api.ts) · [來源權限契約](../../src/contexts/collaboration/contracts/repository-permission.schema.ts)                                                                                                                      | [接線](../../src/bootstrap/operations/repository/repository-access.server.ts)    |

**跨模組並行驗收。** Organization 移轉 Owner 與移除成員若使用同一舊版本，兩者須經同一名冊條件寫入。另一條用例驗證兩名登入者同時核銷單次分享連結時，成功方的來源資格與 accepted 紀錄一致。

**模組接線。** [團隊治理](../../src/contexts/governance/application/organization-manage-teams.command.ts)在委派結構轉移前先核對目標帳戶身分、權限與版次，涉及歸附時另核對指定企業。治理清單和團隊名稱均不得由同版本的錯置快照提供。

團隊成員與邀請流程只接受來源帳戶 ID 與請求相同的名冊。同版異帳戶不可用於列名冊、判定邀請權、分類外部協作者或核銷入會。

團隊成員命令向 `TeamMembershipStore` 讀取同版名冊與團隊後呼叫[純資格轉移](../../src/contexts/governance/domain/organization-membership.aggregate.ts)。Port 的版本條件決定是否可提交，授權政策依同一份來源資料判定。

<a id="ports-3"></a>

### Account 操作、契約與驗收

[工作階段](../../src/contexts/governance/application/iam-session-identity.service.ts)對已由供應端驗證的憑證查核帳戶是否存在。只有簽發及續用投影需要顯示名稱。撤銷全部工作階段必須核對同主體和現存帳戶。

名冊與名稱由 [Organization](organization.invariants.md#ports) 維護，個人發布由 [Gist](gist.invariants.md#ports) 維護。IAM 核對身分及邀請資格。

[LINE 憑證交換](../../src/contexts/governance/application/iam-exchange-line-credential.command.ts)先驗證憑證，僅未綁定者可依明示推薦註冊，發證前再查當前帳戶。[對話註冊](../../src/contexts/governance/application/iam-register-line-chat.command.ts)在同一次重試沿用候選識別，提交後才呼叫身分供應商。

分開驗證本人與他人查詢 → Profile 組織狀態另須雙方仍同屬組織；分開驗證本人與他人查詢 → 私人摘要、贊助連結及個人片段各依可見性判定；刪除組織 （存在依賴）→ 不得提交；外部 Auth 清理 → 按 UID 工作重試，重送建帳不能恢復已刪綁定。

| 能力與用例           | 操作者、資源、授權及狀態效果                                                                    | 模型／用例、入口或 Port                                                                                                                                                                                          | Adapter／組裝與驗收                                                                                                                                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 身分交換、註冊與移除 | 登入者須出示對應 Channel 的有效憑證；註冊時主綁定必須一致。刪除後清理工作可重啟，舊憑證須失效。 | [exchange-line-credential](../../src/contexts/governance/application/iam-exchange-line-credential.command.ts) · [契約](../../src/bootstrap/operations/line-identity/line-identity-line-firebase-token.server.ts) | [接線](../../src/contexts/governance/adapters/outbound/persistence/iam/firestore/iam-line-identity.server.ts)                                                                                                        |
| Profile 與追蹤       | 本人更改公開資料或設定對另一名可見使用者的追蹤，重讀以當前觀看者決定可見關係。                  | [set-follow](../../src/contexts/engagement/application/social-set-follow.command.ts) · [契約](../../src/contexts/engagement/contracts/social-follow-set-follow.contract.ts)                                      | [接線](../../src/contexts/engagement/adapters/outbound/persistence/social/firestore/social-follow.server.ts)                                                                                                         |
| Sponsors             | 本人或有效組織 Owner 刊登、下架外部連結。收藏依目前刊登狀態解析。                               | [sponsors](../../src/bootstrap/operations/account/sponsors/account-sponsors.server.ts) · [契約](../../src/contexts/engagement/contracts/social-sponsors-sponsors.contract.ts)                                    | [接線](../../src/contexts/engagement/adapters/outbound/persistence/social/firestore/social-sponsors.server.ts)                                                                                                       |
| 個人成就             | 可信事件訂閱者按 Issue 關閉原因與操作者判定首次成就。重送保留首次結果。                         | [evaluate-issue-achievement](../../src/contexts/engagement/application/recognition-evaluate-issue-achievement.command.ts) · [契約](../../src/contexts/collaboration/contracts/repository-public.api.ts)          | [訂閱接線](../../src/bootstrap/operations/account/account-collaboration.server.ts) · [徽章寫入](../../src/contexts/engagement/adapters/outbound/persistence/recognition/firestore/recognition-achievement.server.ts) |

**贊助頁交易驗收。** `sponsorsForActor` 呼叫 [Account 用例](../../src/contexts/engagement/application/social-manage-sponsors.command.ts)，由 [Port](../../src/contexts/engagement/ports/outbound/social-sponsor-pages.out-port.ts) 的 Adapter 在同一交易提供最新名冊、刊登與收藏狀態。既有整合案例覆蓋組織所有權和下架；另驗證已有 99 筆收藏時並行收藏兩個不同目標，最多一筆新增。[入口](../../src/bootstrap/operations/account/sponsors/account-sponsors.server.ts)

**模組接線。** 治理讀取 Port 提供具名 Enterprise／Organization 模型，個人讀取提供 User；公開目錄及 IAM 只消費所需事實。既有 Firestore 識別和文件形狀不變。[治理模型](../../src/contexts/governance/domain/organization-account-governed-account.entity.ts) · [來源 Adapter](../../src/contexts/governance/adapters/outbound/persistence/organization/firestore/organization-ownership.server.ts)。管理歸附時，由[組織與團隊命令](../../src/contexts/governance/application/organization-manage-teams.command.ts)查兩側帳戶、各自管理資格與版本。[條件寫入 Port](../../src/contexts/governance/ports/outbound/organization-manage-teams.out-port.ts)交付來源作用域及版本；[領域規則](../../src/contexts/governance/domain/organization-structure-affiliation.policy.ts)產生組織 Patch。解除歸附與清除 Team Link 共用交易。

來源查詢與授權由 Bootstrap 在綁定交易中組裝。 [群組綁定契約](../design/line/SPEC.md)

`account.profile.setFollow` 在寫入前核對觀看者及追蹤目標。組織別名與追蹤的額外回呼只能拒絕。見[回呼權限回歸測試](../../tests/properties/properties-iam-access.test.ts)。

<a id="ports-4"></a>

### Relationship · 公開契約

[contracts/<module>-public.api.ts](../../src/contexts/governance/contracts/iam-public.api.ts) 提供純關係型別及具名規則。已登記的外部 Context 透過 IAM 契約消費，不複製實作。

團隊階層由 Organization 判定。Issue 關係異動使用 IAM 的有效資格，由 [Repository 關係圖](repository.model.md#domain-issue-relation-graph-cases) 判定邊是否合法。純 Relationship 模型不提供 I/O Port、Operation、持久化 Adapter 或通用 Graph 查詢。Account 授權快照以實際來源 ID 綁定目標，版本只在同一來源內比較；不可用呼叫參數補造來源身分。授權、資料披露、版本重驗、事件與提交由各來源用例完成。

來源用例取得當前事實後呼叫純契約，再依來源資格披露或提交；拒絕不產生成功異動。IAM 核銷與 Grant 必須共同提交。參見[唯一總覽圖與權限驗收](iam.model.md#cases-1)。

<a id="domain-rules"></a>

## IAM · Identity, relationships and authorization

### Identity and authentication

- **MUST** Distinguish the principal, internal identity, provider identity, credential and authentication result. Verify both sides of a binding, merge or transfer and define creation, unlinking and invalidation conditions.
- **MUST NOT** Equate principals by display name or mutable email alone. Authentication, provider identity and credential claims cannot confer permanent resource access.
- **SHOULD** Keep principal identity stable when sign-in methods change.

### Identity, governance and eligibility decisions

- **MUST** Distinguish an account's stable identity from its public names and provider bindings. Model the relationship that establishes a role separately from the effective permissions derived for a particular target.
- **MUST NOT** Create a new principal on rename or let reuse of a public name recover a former principal's grants.
- **SHOULD** Verify a rename followed by a provider change and an old-name lookup. Check both the resolved principal and the grants actually available.

### Relationships and effective permission

- **MUST** Specify relationship direction, scope and validity. Distinguish invitation, acceptance, active membership, departure, removal and loss of eligibility. Define how role assignment, inherited grants, restrictions, conflicts and revocation determine effective permission.
- **MUST** Evaluate the principal, action, resource, scope and current policy conditions. Deny when required trusted evidence is missing. Supply only the facts needed by the source decision.
- **MUST NOT** Infer unrelated membership or downstream rights from organization membership, role names or a successful business operation. Never union grants across scopes without an applicable policy.
- **SHOULD** Use least privilege and retain the provenance of relationship and grant changes.

### Membership and ownership transitions

- **MUST** Require [Organization](organization.invariants.md#domain-rules) to protect the last effective Owner when its roster changes. For invitation redemption, distinguish the invitation's validity and recipient from the membership or grant it creates. Verify the permitted use count and the resulting authority together.
- **MUST NOT** Count an unaccepted invitation, inherited access or a stale appointment as a replacement Owner.
- **SHOULD** Exercise two competing removals against the same roster and acceptance racing revocation. Inspect the committed roster, invitation and receipts after each outcome.

### Delegation and revocation

- **MUST** Bound any delegation by its grantor, recipient, delegable permissions, scope and validity. Reevaluate dependent authority when source eligibility changes.
- **MUST NOT** Allow delegation chains, stale snapshots or retries to restore revoked access or amplify authority.
- **SHOULD** Verify a decision matrix covering impersonation, conflicting bindings, changed roles, concurrent revocation, cross-scope denial and independently valid grants.

### Eligibility evidence

- **MUST** Use the [model](iam.model.md#model) to determine identity, roster membership, relationships, and action-specific eligibility separately. Change the scope or generation for the same Actor and verify that old evidence becomes invalid while independently valid authorization remains effective.
- **MUST** Obtain current presence evidence from Channel separately from resource operation eligibility. Verify that older or simultaneous presence events cannot overwrite existing evidence and that restored presence cannot restore revoked resource permissions.
- **MUST** For Relationship changes, apply the matching [access](#domain-authorization-access-rules), [invitation](#domain-invitation-decisions-rules), [membership](organization.invariants.md#domain-membership-rules) or [team](organization.invariants.md#domain-account-rules) rules to the implementing policies.

### L4 and L5 acceptance

- **MUST** Name the model that rejects an invalid transition and the facts that must share its commit. Principal and grant decisions remain separate from roster and binding transitions.
- **MUST NOT** Introduce a second decision in a mapper or read model.

<a id="domain-authorization-access-rules"></a>

## Access evaluation

- **MUST** Recheck the same operation after revoking a role. [Model](iam.model.md#model).

## Identity binding

- **MUST** Check repeated binding of the same external identity.
- **MUST** Require proof from the signed private LINE account, the configured bot's matching private chat and a return code confirmed by the initiating account. Keep challenges short-lived and single-use. Check both directions and resolve competing owners transactionally.
- **MUST NOT** Turn a chat mapping into a resource grant, sign-in credential or notification consent. Bind Telegram consent to the current link generation. Remove the reverse record during account deletion.

<a id="domain-invitation-decisions-rules"></a>

## Access invitations

- **MUST** Verify the replay result for an already redeemed invitation. [Model](iam.model.md#model).
