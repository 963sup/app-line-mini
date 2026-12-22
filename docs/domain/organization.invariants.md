# 帳戶、團隊與名冊 · 不變量與驗收

驗收反例：解除企業連結再重建，舊世代的儲存庫授權不得復活。

[模組清冊](README.md) · [領域模型](organization.model.md) · [不變量](organization.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

<a id="rules"></a>

## 決策條件

- **MUST** Organization owns User account facts, Enterprise, organization and team rosters, namespace claims, affiliation generations and direct owner assignments. IAM authenticates and evaluates grants.
- **MUST NOT** infer eligibility from an identifier, a cached projection or an old receipt.
- **SHOULD** Exercise stale intent, conflicting writes and replay. Check current direct-owner eligibility and expected version in the same attempt. Rejoining cannot restore a revoked grant. Preserve affiliation and team incarnations separately from roster revisions.

<a id="ports"></a>

## 契約與驗收

Retain `account.*`, `iam.member.*`, `iam.membership.*` and `iam.teamMembership.*` IDs. Registration, invitation acceptance, namespace claims and account creation reuse the caller transaction. Recheck ownership at commit.

Disclose directory entries according to current eligibility. A directory entry gives no mutation authority.

| 能力與用例     | 操作者、資源、授權及狀態效果                                                                  | 模型／用例、入口或 Port                                                                                                                                                                                    | Adapter／組裝與驗收                                                                                                         |
| -------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| 帳戶治理與名冊 | 有效 Owner 管理所屬帳戶。以版本更新指派／結構，拒絕移除最後有效 Owner、跨組織或有環父子關係。 | [manage-owners](../../src/contexts/governance/application/organization-manage-owners.command.ts) · [契約](../../src/contexts/governance/ports/inbound/organization-manage-owners.in-port.ts)               | [接線](../../src/contexts/governance/adapters/outbound/persistence/organization/firestore/organization-ownership.server.ts) |
| 組織與團隊     | 管理者對同一帳戶的 Team 改名或換父團隊。以帳戶版次檢查結構；查詢只列可進入範圍。              | [manage-teams](../../src/contexts/governance/application/organization-manage-teams.command.ts) · [契約](../../src/contexts/governance/contracts/organization-manage-teams-input.schema.ts)                 | [接線](../../src/bootstrap/operations/account/account-teams.server.ts)                                                      |
| 帳戶目錄       | 本人從 Session 進入帳戶切換器，依 memberships 與資格列出帳戶。                                | [list-my-accounts](../../src/contexts/governance/application/organization-list-my-accounts.query.ts) · [契約](../../src/contexts/governance/contracts/organization-directory-list-my-accounts.contract.ts) | [接線](../../src/bootstrap/dependencies/account/firestore/account-list-my-accounts.server.ts)                               |

[治理查詢](../../src/contexts/governance/application/organization-read-account-governance.query.ts)先確認直接 Owner，才在同一唯讀快照查關聯組織。[資源搜尋](../../src/contexts/governance/application/organization-search-directory.query.ts)依查詢範圍選擇來源，個人選擇器只查 Profile；每個來源依實際主體驗權後才由目錄合併及限制命中數。

[目錄用例](../../src/contexts/governance/application/organization-list-my-accounts.query.ts)透過[目錄 Port](../../src/contexts/governance/ports/outbound/organization-list-my-accounts.out-port.ts)取得本人與成員事實，依 Organization 的名冊判定，只在企業可見時顯示組織所屬企業。本人目錄僅在原本可見的 Enterprise 列回傳布林值 `hasOrganizationMembership`，表示是否存在[有效組織來源](iam.model.md#model-3)。不回傳來源清單、不新增企業列，也不改變帳戶選取檢查。團隊目錄依[目前可進入的團隊](../../src/contexts/governance/application/organization-visible-teams.query.ts)隱去不可見父團隊。[LINE 註冊](../../src/contexts/governance/application/iam-register-line.command.ts)在同一交易建立身分與推薦歸屬，提交後才確認 Auth。私訊同意依 [Notification 訂閱政策](../../src/contexts/communication/domain/notification-subscription-private-delivery.policy.ts)接受較新觀測或完全相同的重送。登入與群組指令共同使用[有效帳戶解析](../../src/contexts/governance/application/iam-registered-line-identity.service.ts)，只有已綁定、Profile 存在且啟用才可取得登入憑證。

### Username 設定

[伺服器入口](../../src/bootstrap/operations/account/username/account-username.server.ts) 只接受受信任的 Principal。[占名](../../src/contexts/governance/application/organization-change-username.command.ts)與[管理查詢](../../src/contexts/governance/application/organization-read-username.query.ts)先檢核目標，再透過 [UsernameStore](../../src/contexts/governance/ports/outbound/organization-username-store.out-port.ts) 在同次嘗試重驗有效 Owner。[Slug 用例](../../src/contexts/governance/application/organization-slug.command.ts)只在更名時開啟寫入交易，解析與查閱使用唯讀快照。

- `account.username.change` 的[命令](../../src/contexts/governance/application/organization-change-username.command.ts)要求 subject、目標、username、expectedVersion 和 requestId。請求鍵為 1–128 個 ASCII 英數、底線或連字號。首次占名使用版本 0，禁止推測或覆寫現名。
- `account.username.read` 的[查詢](../../src/contexts/governance/application/organization-read-username.query.ts)依穩定目標或單一名稱讀取，回傳 unassigned、current 或 redirect。無資格、目標消失或綁定不完整均回傳 not-found，不公開帳戶對應。
- 涵蓋跨種類搶名、同帳戶併發、改回舊名、重送、撤權、刪除、提交前中止與 Client 直接存取限制。登入後的[設定 RPC](../../src/contexts/governance/adapters/inbound/functions/iam/username)只接受穩定目標和預期登入者，名稱反查保留在內部。展開時讀取，送出後重讀現況，未確認時以原請求鍵重試。

**企業認證 P0。** 只驗證純轉移與結果適用性。正式企業尚未註冊審核 Operation。接入前 IAM 須提供當前委派與有效 Owner 資格，Account 須透過正式入口驗證單一待審、不可重用的案件識別、證據版本及來源世代、交易競爭、意圖重送、歷程、失權與重讀。詳見[政策及驗收](../design/platform/review.md)。

### 合成企業審核試點

[私訊入口](../../src/bootstrap/operations/line-messaging/line-messaging-line-review.server.ts)依開發 Bot、申請人與審核員隔離案件。[儲存介面](../../src/contexts/governance/adapters/outbound/persistence/organization/firestore/organization-review-trial.server.ts)在同一交易讀取最新案件與事件收據，接受時寫入案件、事件歷程和 LINE 待送工作。無效意圖只保留防重收據，查詢不寫入。派送前重驗設定與當前案件，失效工作停止派送。

### 帳戶公開網址

`account.username.resolve` 是已登入的[唯讀 RPC](../../src/contexts/governance/adapters/inbound/functions/iam/username/resolve-username.functions.ts)。`/:username` 以 LINE 登入後的實際 Principal 查核使用者公開檔案資格或組織目前成員資格。設定查詢仍限定本人與有效 Owner。不存在、已刪除、無權或缺少正反向綁定時不回傳目標。私有回應禁止 HTTP 快取。

[頁面](../../src/interfaces/app/pages/iam/profile/iam-username.route.tsx)沿用 SPA。舊名稱及大小寫差異直接替換為現名，個人頁只保留 `tab=followers` 或 `tab=following`，不轉送任意查詢或錨點。組織頁提供已授權的工作區連結。穩定 ID 深層連結仍有效。[Repository](../../src/interfaces/app/pages/repository/repository-slug.route.tsx) 與 [Team](../../src/interfaces/app/pages/iam/team/iam-team-slug.route.tsx) 由 [Slug 命令與解析](../../src/contexts/governance/application/organization-slug.command.ts) 核對目前世代和不可重派的歷史綁定。若重讀時版本或世代變更，舊草稿停用，取消後才能編輯目前資源。分享只使用已提交的名稱。[名稱與可見性](organization.model.md#domain-username-cases-1)區分匿名摘要及登入後的資源解析。

[account.address.list](../../src/contexts/governance/adapters/inbound/functions/iam/addresses/list-addresses.functions.ts) 由[地址查詢](../../src/contexts/governance/application/organization-list-addresses.query.ts)在同一唯讀快照按登入者查詢 1 至 100 筆目標。分批去重讀取目前 Username、Slug 與反向綁定，依原順序保留重複項。帳戶只回傳 Username，子資源須同時符合目前擁有者、世代、存取資格及兩段名稱，否則該項回傳 `null`。未登入或身分不符拒絕整批。導航結果不授予存取權，開啟時仍由目的頁重驗。

### 帳戶所有權與交易

[所有權服務](../../src/contexts/governance/application/organization-ownership.service.ts)將有效名冊投影為跨域授權事實。[所有權 Adapter](../../src/contexts/governance/adapters/outbound/persistence/organization/firestore/organization-ownership.server.ts)以 `firestoreOwnership` 供獨立操作使用。參與既有交易時，`ownershipInScope` 只接受當次範圍，每次操作都檢查範圍仍有效。核對成員與權限通知共同提交或回滾，並拒絕過期範圍與沿用舊版本的重送。

### 帳戶可見性

[管理入口](../../src/contexts/governance/contracts/organization-ownership-manage-owners.contract.ts)以 `inspect` 取得版本和可見性，`visibility` 提交目標布林值與預期版本。[匿名摘要](../../src/contexts/governance/contracts/organization-directory-read-public-summary.contract.ts)依[直接所有權規格](organization.model.md#domain-account-cases-2)只回傳公開名稱。

### 直接名冊與存取決策

| Operation                                                         | Invariant                                                                                    | Oracle                                                                                                               |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| iam.member.add、iam.member.remove                                 | 僅有效直接 Owner 可操作。新增須確認使用者存在，失效指派拒絕加入。移除不得使有效 Owner 歸零。 | [IAM-ROSTER-01](../oracles/organization/ownership-transition.md)                                                     |
| account.owner.grant、account.owner.remove、account.owner.transfer | 授予與轉移以直接在籍為前提。當前版本下結果集合相同則不寫入。                                 | [IAM-ROSTER-01](../oracles/organization/ownership-transition.md)                                                     |
| iam.invitation.accept 的帳戶加入路徑                              | 先核對邀請與來源資格，再沿用同一加入規則。失敗不得完成核銷或發出資格變更。                   | [邀請狀態](../oracles/iam/invitation.md)及 [IAM-ROSTER-01](../oracles/organization/ownership-transition.md) 的加入埠 |
| iam.teamMembership.grant、iam.teamMembership.revoke               | 拒絕用團隊路徑充當帳戶。維護者只管理本團隊成員，僅直接 Owner 可指派角色。                    | [IAM-MEM-01](../oracles/organization/team-membership.md)                                                             |

[名冊授權](../../src/contexts/governance/domain/organization-membership-access-directory.policy.ts)供查詢和異動共用。資源管理入口另依 [IAM-AUTH-01](../oracles/organization/owner-access.md) 核對本人或組織名冊，團隊路徑即使附有同名快照也不成立。

[服務](../../src/contexts/governance/application/organization-ownership.service.ts)核對來源 ID、操作者及版本，取得使用者存在證據。[領域判定](../../src/contexts/governance/domain/organization-ownership.policy.ts)回傳無效、最後 Owner、無變更或替換。舊版本回 conflict，即使異動意圖相同也不略過版本檢查。直接新增遇到殘留指派回 invalid，邀請加入埠回 false。

[提交端](../../src/contexts/governance/adapters/outbound/persistence/organization/firestore/organization-ownership.server.ts)重讀帳戶版本並重驗新增使用者，原子提交名冊、團隊清理、受影響的連結組織版本及存取變更標記。任一必要版本無法推進時整筆拒絕。上述 Oracle 觀察服務與領域結果，交易需另以模擬器驗證。

帳戶維護、團隊管理、贊助頁及組織使用者名稱沿用直接 Owner 判定。既有回呼只可限縮 Owner 路徑。團隊維護者的更名與可見性資格另行判定。

### 目錄讀取與資格判定

`account.directory.read` 經[本人查詢](../../src/contexts/governance/application/organization-read-account.query.ts)先核對本人，再核對回傳 ID。拒絕時不揭露帳戶資料，查無本人沿用 `unauthenticated`。此操作與 `account.directory.listMine` 共用 [IAM-DIR-01](../oracles/organization/directory-entry.md)。

[AccountDirectory](../../src/contexts/governance/ports/outbound/organization-list-my-accounts.out-port.ts) 提供本人資料、成員證據與團隊查詢。[帳戶目錄](../../src/contexts/governance/application/organization-list-my-accounts.query.ts)先核對 memberId，拒絕不在本人清單內的選取，不讀取其團隊。[團隊目錄](../../src/contexts/governance/application/organization-visible-teams.query.ts)在同一讀取範圍核對團隊歸屬、企業連結與三份名冊。額外回呼可拒絕符合資格的結果，省略時仍執行 IAM 判定。公開列名沿用原規則，不取得團隊入口。

<a id="domain-rules"></a>

## Account, Membership, Ownership, Structure and Username

- **MUST** Check current direct-owner eligibility and expected version in the same attempt. Rejoining cannot restore a revoked grant. Preserve affiliation and team incarnations separately from roster revisions.
- **MUST NOT** depend on another context’s domain.
- **SHOULD** Test denial and successful transitions from the same source state.

- **MUST** Use [one roster policy](../../src/contexts/governance/domain/organization-membership-disclosure.policy.ts) for projection and removal. Recheck the current account, team and generation for every [address](../../src/contexts/governance/domain/organization-username-address-access.policy.ts), including batch resolution.
- **MUST NOT** Join by an unscoped team key or authorize a historical alias independently of the current binding.

<a id="domain-account-rules"></a>

## Account

- **MUST** Distinguish stable User identity from mutable names and provider bindings.
- **MUST** Keep Enterprise and Organization versions independent. Check management authority at both endpoints before changing affiliation.
- **MUST** Distinguish direct Owners from derived roles. Use the [Team model](../../src/contexts/governance/domain/organization-account-team.aggregate.ts) for structural changes within its owning account.
- **MUST** Verify rejection of a different account at the same version, generation changes on recreation and loss of inherited access on unlink.

<a id="domain-membership-rules"></a>

## Membership

- **MUST** Distinguish delegated operations from roster writes. [Model](organization.model.md#model).

## Public names

- **MUST** Check the ownership of historical names after renaming.
