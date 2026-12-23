# 帳戶、團隊與名冊 · 領域模型

持有帳戶、名稱、名冊、團隊結構與直接擁有權。組織子團隊可繼承父團隊授權，企業團隊加入組織不會改變團隊持有者。

[模組清冊](README.md) · [領域模型](organization.model.md) · [不變量](organization.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

<a id="scope"></a>

## 責任與邊界

Governance owns account addressing (User and Organization root claims and owner-scoped child claims), separately from Organization rosters, affiliations and direct ownership. IAM authenticates and evaluates grants; source Contexts own the addressed resources and current access.

Retain `account.*`, `iam.member.*`, `iam.membership.*` and `iam.teamMembership.*` IDs. Registration, invitation acceptance, namespace claims and account creation reuse the caller transaction. Recheck ownership at commit.

<a id="language"></a>

## 業務用語

Account, Membership, Ownership, Structure and Username. Membership records participation. Ownership identifies direct governance authority. Affiliation links organizations to enterprises. Team generation identifies a particular incarnation.

<a id="model"></a>

## 模型與生命週期

[Account scope](../../src/contexts/governance/domain/organization-account-directory-owners.policy.ts) selects the requested owner or the subject and current Organizations. The IAM page and the search query merge their applicable grants. Each resource still authorizes its own results. A directory entry gives no mutation authority. [Workspace access signal](../../src/contexts/governance/adapters/outbound/persistence/organization/firestore/organization-access-signal.browser.ts) only prompts a fresh authorized query.

[Management and public titles](../../src/contexts/governance/domain/organization-account-governance-access.policy.ts) require the requested account ID and the matching account kind. Direct ownership authorizes management. Visibility governs the public title. A current address or matching revision cannot substitute for either check.

Check current direct-owner eligibility and expected version in the same attempt. Rejoining cannot restore a revoked grant. Preserve affiliation and team incarnations separately from roster revisions.

A governed account owns its roster and version. A team is scoped to its parent account. Membership, ownership and eligibility projections share that root. A two-account affiliation checks both parties. Namespace reservations retain account identity.

### 帳戶種類、聚合與身分

Account 名冊允許的具名意圖 （加入成員）→ Account 查核目標 User，Organization 核對操作者是否為有效直接 Owner；Account 名冊允許的具名意圖 （移除成員）→ 同步撤銷直接指派；Account 名冊允許的具名意圖 （單獨撤銷直接 Owner）→ 保留成員資格；Account 名冊允許的具名意圖 （授予或移轉）→ 變更直接 Owner 指派。

企業團隊異動涉及多個連結組織時，交易先驗各版本可安全加一，否則團隊、組織與存取通知均不變。治理名冊與直接 Owner 皆未變仍驗權及版本，成功沿用原版、不寫入。全域目錄由 Account 維護跨 Owner 游標及讀取預算，來源只回授權列與續讀位置。

Account 是 User、Enterprise、Organization 三種來源模型的聯合，不是三種帳戶共同的寫入聚合。Account Directory Entry 是受授權的讀取投影，不具來源寫入權。

| Domain Module                                                                                   | Domain Model                                                                                                                | 專屬責任與 Aggregate Boundary                                                                                                                                  |
| ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [username](../../src/contexts/governance/domain/organization-account-addressing.aggregate.ts)   | UsernameState、UsernameReceipt                                                                                              | 同一交易保護現名、不可移轉的名稱綁定與請求收據                                                                                                                 |
| [account](../../src/contexts/governance/domain/organization-account-user.entity.ts)             | User                                                                                                                        | 平台 UID 識別自然人；本人帳戶及註冊／移除的身分生命週期。Profile、LineBinding、Gist 等仍按原有不變量各自維護，不納入一個巨型聚合。                             |
| [account](../../src/contexts/governance/domain/organization-account-enterprise.entity.ts)       | Enterprise                                                                                                                  | 每個企業 ID／version 是獨立治理根，含企業名冊、Owner、Team；企業必須由獨立 Organization 建立，不隸屬其他企業。旗下組織由其歸附事實推導，不保存第二份組織名單。 |
| [account](../../src/contexts/governance/domain/organization-account-organization.entity.ts)     | Organization、EnterpriseAffiliation                                                                                         | 每個組織 ID／version 是獨立治理根，含自己的名冊、Owner、Team、可選企業歸附及獨立歸附世代。庫的基礎權限設定也是組織來源事實，由 IAM 評估。                      |
| [account](../../src/contexts/governance/domain/organization-account-governed-account.entity.ts) | GovernedAccount、[GovernanceState](../../src/contexts/governance/domain/organization-account-governance-state.aggregate.ts) | Enterprise／Organization 共用治理規則及初始有效 Owner；不為 User 建立成員名冊。建立及寫入檢查種類，不能將組織專屬欄位寫入 Enterprise。                         |
| [account](../../src/contexts/governance/domain/organization-account-team.aggregate.ts)          | Team、Team Link、Parent Team                                                                                                | Team 歸屬其 Enterprise 或 Organization；父子關係僅適用組織。企業團隊連結引用來源 Team，不複製名冊。                                                            |

企業團隊一律以可見模式建立，不設父子或維護者。既有隱藏資料需明確發布。組織直接成員預設可建立團隊並成為維護者，Owner 可關閉。巢狀團隊限同組織可見團隊，變更父團隊需 Owner 或同時維護兩隊。子團隊繼承祖先資源權限，衍生成員不寫入直接名冊。Owner 刪除父團隊會一併移除子樹。

組織成員頁僅編輯 `members` 直接名冊。企業團隊資格由團隊或組織連結管理。資源授權與本人目錄各依一致快照中的企業歸附、團隊連結與名冊推導[有效資格](iam.model.md#model-2)，不得回寫聯集。企業團隊名冊變更須同交易更新連結組織版本，使舊版命令衝突。僅透過企業團隊加入者以個人存取訊號更新目錄。

Enterprise 建立與起始 Organization 的歸附共同提交；直接歸附與解除需要雙端 Owner。依 [GitHub Enterprise Cloud](https://docs.github.com/en/enterprise-cloud@latest/admin/managing-accounts-and-repositories/managing-organizations-in-your-enterprise/adding-organizations-to-your-enterprise)，企業 Owner 可直接建立旗下組織，或邀請獨立組織。邀請由組織保存，待核准時可取消或重送，組織 Owner 同意後由企業 Owner 確認，確認時重驗同意者資格。移轉需來源與目標企業 Owner 同一人，同交易查核三方版本並撤銷舊連結。通知採站內設定頁，未涵蓋郵件與 GitHub 訂閱規則。企業團隊指派及解除由 Enterprise Owner 操作，限定已歸附組織，交易檢查雙端版本。Enterprise Owner 資格不自動授予 Organization Owner 資格。User 或 Organization 可擁有 Repository／Project；其來源所有權由各目的 Context 保存，不在 Account 重複記錄。

Firestore 保留 `users/{uid}`、`accounts/{accountId}` 及既有識別和世代。組織變更連結時在同一交易更新每個有效連結必備的 teamLinkVersions，僅記錄當前連結的建立版本。讀取 Adapter 以現有帳戶名稱空間映射治理模型；不寫入額外 discriminator、不新增根集合、不回填。公開 Operation ID 維持不變。本人目錄以選填的 `viaEnterpriseTeam` 標示僅經企業團隊加入的組織。

[OwnershipSnapshot](../../src/contexts/governance/domain/organization-ownership.policy.ts) 將成員與直接 Owner 指派綁定到同一個帳戶 ID 和版本，供跨資源授權及邀請判定唯讀使用。[MembershipRoster](../../src/contexts/governance/domain/organization-membership.aggregate.ts) 另含可公開成員及團隊名冊，供名冊查詢和異動使用。兩者都不獨立持久化。

[帳戶名稱空間](../../src/contexts/governance/domain/organization-account-governance-namespace.vo.ts)區分既有組織與企業識別，拒絕團隊路徑。外部輸入仍須通過完整 UUID 檢查。Team ID 依歸屬定位，parentTeamId 限同組織。設置或更換父團隊時，從指定父團隊沿同一帳戶快照上溯，拒絕歸屬不符、斷鏈或循環。解除僅驗子團隊歸屬。團隊目錄、更名、刪除與新增企業團隊連結都以來源團隊的 ownerAccountId 核對歸屬。移除成員同時處理 Owner 資格。Account 要求至少一名有效 Owner，IAM 評估操作者資格及異動，雙方共用版本化儲存介面提交。[所有權](../../src/contexts/governance/domain/organization-ownership.policy.ts) · [治理服務與條件寫入](../../src/contexts/governance/application/organization-ownership.service.ts) · [父團隊](../../src/contexts/governance/domain/organization-structure-hierarchy.policy.ts) · [治理交易](../../src/contexts/governance/adapters/outbound/persistence/organization/firestore/organization-ownership.server.ts)

LINE 身分解析以主綁定決定是否已註冊，替代識別與主 UID 不一致時停止。個人檔案刪除與 Auth 清理工作一併登記，外部身分移除失敗可接續。Core 提供 Principal 形狀，驗證 Token、簽發及刪除 Auth 使用者由技術 Adapter 執行。[身分政策](../../src/contexts/governance/domain/iam-identity-line-binding.entity.ts) · [清理用例](../../src/contexts/governance/application/iam-delete-firebase-identity.command.ts)

### Username 一致性邊界

[Username 目標](../../src/contexts/governance/domain/organization-account-addressing.aggregate.ts)只接受個人 UID 或組織識別。Profile 顯示名稱與 LINE 綁定不參與目標識別。遵循[名稱規格](#公開名稱與轉址規格)。`users` 或 `accounts` 的 `username` 欄位持有現名與獨立版本，新組織必須在建立交易取得版本 1 的公開 ID。個人帳戶未設定時版本為 0。實際改名才加一，與組織治理版本分開。每個正規化名稱只占用一個 `accountUsernames/{name}` 文件，值為固定 kind 和 ID。新增綁定只可建立，不能覆寫。讀取歷史名稱時核對目標存續、權限和現名反向綁定。刪除帳戶後保留名稱，停止解析，穩定 ID 不得重用。

`accountUsernameReceipts` 以登入者與 requestId 的穩定 tuple 雜湊為鍵，保存目標、正規化名稱、預期版本與結果版本。成功及同名確認都寫收據，同名不更新現名。完全相同的重送回傳當時結果，不回寫舊版本。後續狀態須重讀。相同請求鍵換意圖、競爭失敗或版本過期回傳 conflict。必要綁定缺失回傳 inconsistent。這些拒絕均無寫入。結果未確認時使用原鍵重送。收據及歷史綁定不設自動過期，尚無獨立事件消費者。

### 名冊公開與網址資格

[公開性](../../src/contexts/governance/domain/organization-membership-disclosure.policy.ts)是帳戶名冊上的選擇。本人在目前版本公開或隱藏，移除成員同時清理公開標記。團隊查詢取帳戶和團隊名冊的交集。維護者必須仍在兩份名冊，角色指派另需直接 Owner 資格。單次讀取不授予後續異動權。

[網址資格](../../src/contexts/governance/domain/organization-username-address-access.policy.ts)由 Username 使用來源帳戶和團隊事實判定。單筆與批次查詢都以來源 ID、完整團隊 ID 和當前世代組合識別。企業管理與一般解析分開授權。重用同名團隊不得重用舊世代。公開名稱的現行與歷史指向在同一快照驗證。Repository 自行決定庫的讀取與移轉資格。

### Team changes and evidence

An Organization Owner or a maintainer of both teams may move a child immediately. A maintainer of just one team may request the edge. In the existing `set-parent` operation, `review` accepts `request`, `cancel`, `reject` and `approve`. An absent review requests an immediate change. The request is pending on the child at the resulting account version. Approval requires a different actor who manages the opposite team or owns the organization. Recheck authority, visibility, account identity, ancestry and optimistic version at decision time. Removal of a pending request is atomic with the decision. An intervening change of account version invalidates the request, including unrelated edits. No grant exists until approval. [Two-sided approval and revocation](../../tests/properties/properties-team-governance.test.ts).

Team slugs follow the canonical address and current incarnation. Only an Organization Owner or current team maintainer may change an organization team slug. An enterprise team has no maintainer. Issue and discussion mentions use the organization username and the current team slug, or the assigned enterprise team's slug prefixed with `ent:`. Resolve the alias and verify both sides of the current address in one transaction. A mention of a visible parent includes its descendants. Recipients must still have access to the source repository. A missing, secret, disabled or detached source cannot supply recipients. The mention switch controls mentions of that team. The existing personal mention syntax remains available.

#### Enterprise limits

The creation and membership guards cap enterprise teams at 2,500 per enterprise and 5,000 accounts per team. These are logical limits. The current aggregate stores rosters together in one Firestore document. Check actual document and transaction capacity before promising those numbers at scale.

團隊建立時產生獨立 incarnation。每筆企業團隊連結使用組織寫入版本，重新連結後不得重用原授權。讀取時拒絕重複、跨帳戶、缺少建立識別碼、非法階層或缺失連結版本的名冊。企業團隊公開且不可設定階層、維護者或待審父團隊。組織團隊的建立者為初始維護者。

<a id="domain-account-cases"></a>

## Organization / account · Account governance

[User](#domain-account-user) retains a UID across profile edits. [Organization](#domain-account-organization) and [Enterprise](#domain-account-enterprise) each own an independent versioned roster. [Team](#domain-account-team) changes within its parent account. A cross-account link changes the organization without transferring ownership of the enterprise team.

[Governance state](../../src/contexts/governance/domain/organization-account-governance-state.aggregate.ts) starts each Enterprise or Organization at version 1 with the creator as its only direct member and direct Owner. A missing name stays absent. Each account owns its own roster and version. [Relationship](../../src/contexts/governance/domain/organization-ownership.policy.ts) checks current direct assignments against the roster and protects the last effective Owner. See the [initial state Oracle](../oracles/organization/governance-state.md).

建立組織時，依[公開 ID 分配規則](../../src/contexts/governance/domain/organization-account-initial-login.policy.ts)在同一筆交易寫入首位 Owner、公開 ID、反向綁定及建立收據。
一般組織和企業下的組織共用此規則。企業使用獨立的網址命名空間。
優先將合法顯示名稱轉小寫，空白改為連字號。重名時附加組織 UUID 前 12 碼。
中文、過長或保留名稱改用 org 加識別尾碼。若再撞名則使用完整 UUID 的 32 碼。
所有候選均已占用時，整筆建立失敗。顯示名稱後續變更不會更動 Login。
重送建立請求必須核對現行綁定。改名後保留歷史名稱，寫入一律核對目前 Login。
儲存庫一般建立、私訊建立與 Fork 都在寫入交易內驗證 Owner 的現行公開 ID。

Trace [creation and ownership](../../src/contexts/governance/application/organization-ownership.service.ts) and [team changes](../../src/contexts/governance/application/organization-manage-teams.command.ts).

Effective Owner decision (on roster and directly assigned) → Count as effective Owner; Effective Owner decision (management role only) → Do not count; Effective Owner decision (attempt to remove last Owner) → Reject; roster and assignments unchanged on reread.

Effective Owners are only the intersection of direct account roster and direct Owner assignments. Set union does not grant management rights.

<a id="domain-account-cases-2"></a>

### Public and Private

Enterprises and organizations retain their own visibility, defaulting to Private when unset. Only direct Owners on the roster can switch based on the account version read. Only one concurrent update succeeds; reread after conflict. Switching does not change parent, child, or Repository settings.

Public allows guests to read the name from the overview URL; show the identifier when unnamed. Private, withdrawn, and nonexistent accounts all return `not-found` to public queries. Rosters, Teams, work, and management rights still follow original authorization.

- [ ] Distinguish direct Owners from derived roles, including operation and test paths.

<a id="domain-account-enterprise"></a>

## Organization / Account · Enterprise governance

Direct references: [commands/enterprise/review-trial.ts](../../src/contexts/governance/application/organization-review-trial.command.ts), [ports/in/enterprise/review-trial.ts](../../src/contexts/governance/ports/inbound/organization-review-trial.in-port.ts).

[Effective membership](../../src/contexts/governance/domain/organization-account-effective-membership.policy.ts) groups current organization evidence for [the signed-in directory](../../src/contexts/governance/application/organization-list-my-accounts.query.ts). [IAM-ENT-01](../../tests/oracles/organization/organization-enterprise-membership.oracle.test.ts) covers direct and linked membership, loss of the final source and changes of affiliation.

A is affiliated with E; B remains independent (detach A from E) → Check affiliation generation and update only A's affiliation and links; after that update (recheck A) → A retains governance rights, not transferred to E; after that update (recheck B) → B is unaffected and remains independent.

- [ ] Verify management scopes of the enterprise and affiliated organizations, including operation and test paths.

<a id="domain-account-organization"></a>

## Organization / Account · Organization affiliation

Direct references: [manage-teams.ts](../../src/contexts/governance/ports/outbound/organization-manage-teams.out-port.ts), [ownership.ts](../../src/contexts/governance/application/organization-ownership.service.ts).

Affiliated with E1 → Affiliated with E1: direct change to affiliation with E2 is conflict even when both endpoints are eligible; Affiliated with E1 → Independent: detach successfully and clear enterprise Team links; Independent → Affiliated with E2: apply with new version, establish only after permission checks at both endpoints.

- [ ] Verify permissions at both endpoints when changing affiliation, including operation and test paths.

<a id="domain-account-team"></a>

## Organization / Account · Team governance

Recheck effective eligibility after removing a Team link.

Parent Team → Child Team → Grandchild Team; Grandchild Team (attempt to become parent of Parent Team) → Reject cycle; Child Team (recheck eligibility after detaching parent Team) → Retain B and direct members; Child Team (enterprise Team link) → Determine separately by affiliation; parent-child relationship is not a substitute.

### Team names and visibility

- For a new Team, trim the name and replace consecutive spaces with hyphens, then attempt to obtain an alias in the same transaction under the [Core naming contract](../../src/core/README.md). Retain stable ID when format is inapplicable or name reserved. Owner maintains existing aliases independently.
- `account.team.setVisibility` requires the current account version and either effective direct ownership or current maintainer status on that Organization team. Default to Secret when unset. Visible additionally lists names to members of that account, without roster, selectable Team ID, or cross-account links. Secret removes that display. Team members' and managers' existing eligibility is still decided by their respective sources.
- The [directory](../../src/contexts/governance/application/organization-list-my-accounts.query.ts) returns `listedNames` separately from enterable `teams`. Only the latter are switchable.

- [ ] Recheck effective eligibility after removing a Team link, including operation and test paths.

<a id="domain-account-user"></a>

## Organization / Account · User accounts

Direct references: [list-my-accounts.ts](../../src/contexts/governance/ports/outbound/organization-list-my-accounts.out-port.ts).

Personal account identity (two people have the same display name) → Identify by respective UIDs; Personal account identity (display name changes) → Original User ID unchanged; Personal account identity (platform-wide unique name) → Managed by Username.

User: +String uid, +String displayName; Username: +String name; Username → User: resolve to stable identity.

- [ ] Distinguish account identity from mutable names, including operation and test paths.

<a id="domain-membership-cases"></a>

## Organization / Membership · Membership

Direct references: [commands/membership/change-team-membership.ts](../../src/contexts/governance/application/organization-change-team-membership.command.ts), [ports/out/membership/change-team-membership.ts](../../src/contexts/governance/ports/outbound/organization-change-team-membership.out-port.ts).

Distinguish delegated operations from roster writes.

grant: Member and Team belong to the same account roster? (No: member absent or Team belongs to another account) → No update; grant: Member and Team belong to the same account roster? (Yes) → Transaction version still valid?; Transaction version still valid? (No, stale version race) → No update; Transaction version still valid? (Yes, repeated grant) → Retain only one member record.

- [ ] Distinguish delegated operations from roster writes, including operation and test paths.

<a id="domain-username-cases"></a>

## Organization / username · Public names

Direct references: [register-line-chat.ts](../../src/contexts/governance/application/iam-register-line-chat.command.ts), [change-username.ts](../../src/contexts/governance/application/organization-change-username.command.ts), [slug.ts](../../src/contexts/governance/application/organization-slug.command.ts).

A changes name; old name reserved for A (resolve via new or old name) → Recheck target read access under current eligibility; A changes name; old name reserved for A (claim reserved name) → Reject; A changes name; old name reserved for A (reclaim old name) → Determine according to current eligibility; A changes name; old name reserved for A (delete account) → Reserved name remains unreleased.

<a id="公開名稱與轉址規格"></a>

### Public Name and Redirect Specification

[Account Addressing](../../src/contexts/governance/domain/organization-account-addressing.aggregate.ts) owns name reservation, historical bindings and redirect decisions from source snapshots in Governance (existing module ID `organization/username`), not organization membership. IAM registration reuses the same root claim; Repository and Team own their source lifetime, current access and child-name selection. Core shares only [slug segment syntax](../../src/core/resource/resource-location.core.ts); root reserved words, uniqueness, claim transactions and redirect eligibility are not Shared Kernel. HTTP routing applies the resolved destination without deciding eligibility.

<a id="名稱與唯一範圍"></a>

#### Names and Uniqueness Scope

| Name     | Input and Normalization                                                                                                   | Uniqueness Scope                                                                                                                                                                                            |
| -------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Username | 1–39 ASCII alphanumeric characters, with single hyphens permitted between alphanumerics; total length includes separators | User and Organization share one platform-wide key, without account kind, LINE Channel, or workspace                                                                                                         |
| Slug     | 1–100 ASCII alphanumeric characters; separators may be single hyphens or underscores; total length includes separators    | Repository is partitioned by User or Organization; Team by owning Organization or Enterprise; Enterprise is unique in the platform enterprises collection. Different collections and Owners may share names |

- **MUST** pass a single path segment decoded once. Validate syntax before lowercasing; reject whitespace, leading/trailing or adjacent separators, non-ASCII characters, and remaining encodings. Invalid values return `undefined` rather than being automatically rewritten from display names.
- **MUST** obtain canonical names and logical unique keys with `namespaceEntry`. Root names avoid system reserved words, including existing pages, APIs, static assets, and planned users, orgs, and settings. Check existing reservations and historical bindings before adding root routes. Reserved words restrict only root names.
- **MUST** include the Owner's stable kind, ID, collection, and Slug in child resource keys. Owner renaming does not change child resource keys. Logical-key JSON tuples are only for exact comparisons; Adapters choose safe persistence representations.
- **MUST NOT** replace UID, LINE bindings, ResourceRef, or source authorization with public names. Existing Repository display names, Wiki Unicode paths, and within-collection numbers remain managed by their original contracts.

<a id="占名與改名"></a>

#### Name Reservation and Renaming

`planNameChange` receives namespace, stable target, source current name, requested value, and same-transaction snapshot. On initial configuration, current name is `null`. Snapshots only need to read affected keys; a stable ResourceRef value means reserved, `null` means confirmed unreserved, and unread keys must not be assumed empty.

| Result         | Source Application Behavior                                                                                                                |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `bind`         | Bind new key to the same target, update the sole current name, and retain old binding. Original target may change back to its own old name |
| `unchanged`    | Current name binding is correct and normalized request value matches; create no alias or event                                             |
| `invalid`      | Reject writes for invalid names, reserved words, target, or scope                                                                          |
| `conflict`     | Another target holds the current or historical name; reject writes                                                                         |
| `inconsistent` | Required reads missing or source contradicts binding; stop and reverify, no overwrite                                                      |

- **MUST** verify actor, current target, name version, and affected unique keys in the same transaction when Account handles Username, then commit current name and bindings. Competing same-name requests allow one target only to succeed. Failure leaves neither reservations nor success events; unknown outcomes are reconciled using source intent and committed state.
- **MUST NOT** release historical keys to other targets. After deletion, old keys remain reserved and stop resolving. Child resources transferred across Owners must not automatically redirect across scopes before a source transfer contract exists.

<a id="單次轉址"></a>

#### Single Redirect

- **MUST** have source first look up the stable target by input key, verify its existence, current scope, and read eligibility, then provide current name and bindings to `resolveName`. Both current name and input key must point to that target. Missing, invalid, conflicting, or unauthorized requests do not reveal destinations.
- **MUST** return `current` for exact current-name matches. Case differences or historical names return `redirect` and the latest segment. For example, if ming becomes ming-wang and then wang, both historical keys resolve directly to wang. Changing back to ming creates no redirect loop.
- **MUST** have routing verify Owner and child resource at each level, then compose one in-app destination retaining only query parameters and anchors allowed by the page. Avoid permanently caching mutable names. The model accepts no arbitrary redirect URLs and does not execute HTTP responses.

Snapshot tests do not prove atomic reservation, receipts, concurrent writes or delivery; verify those at the source operation and transaction boundary.

<a id="domain-username-cases-1"></a>

#### URLs and visibility

| Resource                        | Canonical URL                                                       | Name scope                                           |
| ------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------- |
| User, Organization              | `/:username`                                                        | Shared platform root names                           |
| Enterprise                      | `/enterprises/:enterprise`                                          | Enterprise collection                                |
| Enterprise Team                 | `/enterprises/:enterprise/teams/:slug`                              | Owning enterprise                                    |
| Organization Team               | `/orgs/:username/teams/:slug`                                       | Owning organization, retain `/:username/teams/:slug` |
| Repository                      | `/:username/:name`                                                  | Owning person or organization                        |
| Organization Project            | `/orgs/:username/projects/:number`                                  | Organization-local number, resolved after sign-in    |
| Issue, Discussion, Pull Request | [Repository subresources](../../src/interfaces/app/pages/README.md) | Repository-local type and number                     |

- **MUST** Recheck Owner, collection, and current generation for subresources. Public Repositories can be shared independently of private organizations; responses omit Owner rosters. User profiles retain sign-in restrictions. Public parents do not override children's own visibility settings.
- **MUST** Recheck management eligibility, version, and generation on name writes. Retain old names; replay does not roll back current names. After account deletion, Repository transfer, or Team recreation, original bindings must not grant access to new targets.
- Compatibility migration retains IDs, current names, historical keys, and receipts. Repository addresses use the current owner Username and Repository name when it is a single ASCII segment of 1–100 letters, digits, periods, underscores or hyphens, excluding `.` and `..`. Repository names use the owner-scoped reservation index. A live name precedes any historical address. Names outside that syntax may use an Account Slug or stable ID. Renames and transfers preserve prior name links subject to current permissions.

- [ ] Check historical name ownership after renaming, including operation and test paths.
