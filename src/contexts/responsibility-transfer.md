# Bounded Context 職責移交映射

[Decision identity, authority and evidence](../../docs/architecture/adr/0006-semantic-evidence.md)

## 移交判準與復原

現行決策權查 [Domain Map](domain-map.md)。每筆新移交記錄識別、原因、原主與承接者、事實及不變量、契約及資料鍵、權限、切換條件、驗證、復原方式與狀態。盤點記錄不等於核准切換。

1. **提案**　雙方確認唯一決策者、寫入者、讀者資格、交易邊界和歷史資料責任。未確認前保留原寫入路徑。
2. **切換**　凍結或隔離舊寫入，核對版本及水位，驗證允許、拒絕、重送與跨域失敗。共同交易不得部分成立。
3. **驗收或復原**　以新舊身分重讀，核對權限、完整性和無重複效果。失敗時停止新寫入，對帳並重放差額後再恢復單一來源。保留稽核證據。

## GOV-06-8 決策與資料保管

見 [ADR-0010](../../docs/architecture/adr/0010-governance-authority.md)。工作階段資格從 Firebase HTTP 介面收回 IAM，成員公開性和網址資格由 Organization 共用模型判定。私訊同意及目的地由 Notification 判定，綁定文件仍由 IAM 保管。內部庫公開摘要的登錄決策權回到 Repository。保留原始鍵、交易及 Law 識別，許可與拒絕須在相同輸入重驗。

## IAM-04-6 帳戶治理與群組綁定

[Account](governance/organization/domain/account/README.md) 收納 User、Organization、Enterprise、Team 與治理初始化。Team 的異動使用所屬帳戶版本。組織歸附仍驗證兩個治理根。[Relationship](governance/iam/domain/authorization/README.md) 判定指派、邀請與有效資格，邀請核銷與來源授權在同一次交易提交。撤銷邀請不能代替撤回既有授權。

[Group Binding](communication/channel/domain/group-binding/README.md) 承接原 Identity 的群組在席證據及原 Ownership 的配對與能力窗口。Identity 保留個人綁定，憑證與工作階段由既有驗證端查核。Profile 的顯示資料與 Username 的歷史綁定分別維護。操作名稱、集合與跨域契約均沿用。

## IAM-04-5 名冊授權與識別

[Relationship](governance/organization/domain/membership/access-directory.ts) 決定名冊管理資格。用例載入同一版本的事實、限定可見欄位及條件提交。[Username](governance/organization/domain/username/username.ts) 判定穩定目標，契約沿用此判定。[OwnershipRequest](governance/organization/application/ports/in/ownership/manage-owners.ts) 由輸入 Port 定義，提供給操作契約與 Bootstrap。資料歸屬與跨域依賴不變。

## IAM-04-4 目錄與公開識別

Organization 決定[本人讀取與名冊資格](governance/organization/ports.md)、組織別名的成員資格及追蹤者的公開讀取資格。回呼只能限縮。Bootstrap 接入資料來源，Repository 與 Project 各自篩選搜尋結果。快照與寫入交易邊界不變。

## IAM-04-3 邀請、來源授權與歸附

**已移交判定。** IAM 透過既有 Repository 供應端取得直接角色政策，保留邀請與核銷。帳戶的歸附及連結世代由 [Affiliation](governance/organization/domain/structure/affiliation.ts) 計算，Firestore 以原版本護欄提交。既有 Operation、邀請鍵、accounts、accessInvitations、repositories 及存取標記的寫入者均不變。無回填。

[驗收映射](governance/iam/ports.md)涵蓋發行、核銷及連結。切換須確認核銷失敗不產生部分授權，重新歸附不能重用舊連結。若需復原，同步回復角色埠及接線，保留世代清理與雙端版本檢查，不回退已提交版本。

## IAM-04-2 名冊異動與 Owner 授權

**IAM 內部移交。** 有效 Owner 由直接在籍與指派共同決定。Membership 在合併繼承成員前先取得 Ownership 的有效指派。應用服務將名冊替換、最後 Owner 及無異動判定交回 [Relationship](governance/organization/domain/ownership/ownership.ts)。Bootstrap 只接線讀寫能力，不能授予資格。

[契約與驗證](governance/iam/ports.md)保留 Operation、版本、邀請核銷及衝突映射。原 accounts、users、accessInvitations 與 workspaceAccessChanges 的鍵及寫入者不變。無回填。切換前須核對正常名冊結果與寫入意圖、拒絕失效指派並驗證競爭提交。若須回復接線，保留直接 Owner 守衛及失效指派拒絕規則，核對帳戶與連結組織版本後再開放異動。

## IAM-04 帳戶初始化與目錄入口

**IAM 內部移交。** 版本、名稱與初始名冊隨帳戶建立，由 [Ownership](governance/organization/domain/account/governance-state.ts) 建立初始狀態。Relationship 保留當前 Owner 判定及名冊變更規則。公開契約、建立交易、資料鍵及集合不變。

[目錄查詢](governance/iam/ports.md)直接執行 Relationship 的資格判定。Bootstrap 提供快照讀取，既有篩選回呼只可限縮。以 [IAM-DIR-01](../../docs/oracles/organization/directory-entry.md) 驗證放行回呼無法擴權，以 [IAM-ROOT-01](../../docs/oracles/organization/governance-state.md) 驗證建立結果。若須回復初始化位置，連同契約匯出一起回復，保留目錄資格檢查。

## REL-01 IAM 治理關係與 Repository 來源規則

**已移交純判定。** 以能使判定失效的事實決定權責。原 IAM Relationship 依下表收斂。

| 失效條件                               | 決策者與不變量                                                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 名冊、直接指派或治理作用域改變         | IAM Membership、Ownership、Access 守住直接 Owner 與有效名冊交集及最後 Owner。                                                                    |
| 隸屬解除、團隊重建、階層改變或邀請核銷 | IAM Affiliation、Team Links、Hierarchy、Invitation 管理連結世代、無環階層及一次核銷。                                                            |
| 有效授權來源改變                       | IAM Role、Permission 依當前資格推導角色。Repository 依[來源狀態](collaboration/repository/domain/repository/access.ts)判定摘要、讀寫與封存限制。 |
| Issue 改派或留言變更                   | Assignment、Collaboration 移至 [Repository Issue](collaboration/repository/domain/issue/participants.ts)。參與不授權。                           |

[來源契約](collaboration/repository/ports.md)接手權限組合與參與者查詢。沿用 Operation、集合、資料鍵、寫入者與原交易，邀請核銷和授權仍共同提交。無資料搬移。切換以[權限](../../docs/oracles/iam/repository-permission.md)及[參與者](../../docs/oracles/repository/issue-participation.md)驗證與新舊判定一致為條件。若結果不符，整批回復政策、契約及呼叫端，不建立第二條寫入路徑。

## GRAPH-01 Issue 關係圖判定

**已移交純規則，未遷移資料。** 父子與阻擋邊的合法性取決於同種 Issue 圖。由 IAM Relationship 移至 [Repository 關係圖](collaboration/repository/domain/issue-relation-graph/README.md)，移除 IAM 的圖判定匯出。IAM 仍提供操作者資格與團隊階層判定。[Repository 持久化契約](collaboration/repository/contracts/persistence.ts) 保留 permitsIssueRelation。參與者查詢見 REL-01。

- 保留五個 Issue 關係操作、端點權限、issueRelations 鍵及 issueGraphVersions 分類版本。寫入者及交易邊界不變，改掛失敗不得移除原邊。
- [圖規則驗收](../../docs/oracles/repository/issue-relations.md) 覆蓋同種邊判定。遷移時以四個節點的有效圖比對新舊判定，另以 Firestore 模擬器及替代資格資料核對重送、拒絕、改掛與競爭寫入。未驗證部署授權。
- 如判定不一致，停止切換並一併回復政策及匯出路徑。先核對已寫入的邊與圖版本，保留單一寫入者。

## REG-01 集合清冊校正

**已校正登記，未遷移資料。** 原 Repository 清冊依歷史 Adapter 分組。按實際決策與寫入契約改列 [Resource](operations/resource/firestore-collections.json)。

| 來源責任                                            | 沿用集合                                                                                                              | 寫入依據                                                                                                                                                                                                                              |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Human 群組互動收據                                  | lineGroupInteractions                                                                                                 | [用例](operations/workforce/application/commands/participation/group-check-in.ts) 決定收據，[Adapter](../infrastructure/persistence/workforce/firestore/group-check-in.server.ts) 依目的地與事件寫入。Activity 仍由 Repository 記錄。 |
| Intangible 政策、證據、撤回、推論額度及私訊工作階段 | lineConversations、lineConversationEvidence、lineConversationRevocations、lineConversationSpend、linePersonalSessions | [來源契約](operations/resource/contracts/persistence.ts) 與[儲存交易](../infrastructure/persistence/channel/firestore/conversation.server.ts)                                                                                         |
| Intangible 確認日期                                 | scheduleCalendarEntries                                                                                               | [日期決策](communication/channel/application/commands/conversation-services/conversation/manage-calendar-entry.ts) 與[固定鍵](../infrastructure/persistence/channel/firestore/calendar-entry.server.ts)                               |

驗收比對四份清冊的聯集與唯一性。舊合約修訂仍由 Repository 保管。沒有變更資料路徑、存取規則、交易或 Operation ID。若登記有誤，成對還原清冊並重驗唯一性。

## 歷史盤點與交接依據

以下保留四域時期的交接決策。現行群聊來源與確認事項歸 [Channel](communication/channel/model.md)，摘要選取歸 [Notification](communication/notification/model.md)，推論預算歸 Resource.Intangible。

IAM 接管原 Account 與 Relationship 的公開契約。Repository 接管原 Content 的公告。Resource.Intangible 接管群聊來源、確認事項與摘要。外部呼叫沿用既有 Operation ID 與回應形狀。收斂程式邊界不改變資料鍵、交易範圍和業務授權。詳見 [Domain Map](domain-map.md#bounded-contexts界限上下文)。

沿用 f8c3745 的盤點編號，已移除的項目保留空號。現行權責及未啟用條件以各來源章程為準。切換維持已發布的路徑、來源識別及交易，在 [M06／M07](../../docs/development/architecture.md#變更與驗收) 核對實際差異。

| #   | 原盤點能力           | 來源能力及權威證據                                                                                                                                                                                                                                | 裁定與生效範圍                                                                                                                                                                                           |
| --- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Account              | LINE 綁定、在席、資源世代及渠道資格由 [Account 綁定](communication/channel/domain/group-binding/resource-group.ts) 管理。                                                                                                                         | **IAM 的 Account 模組**。Ownership 管理資源關聯與世代，Identity 判斷在席證據。對話模組每次按用途與資源資格重查。                                                                                         |
| 2   | Content              | 原文、收回、附件解析結果、候選與人工決定共用原政策世代及 [交易](../infrastructure/persistence/channel/firestore/conversation.server.ts)。                                                                                                         | **直接遷移**。整體移交 Resource.Intangible，原文件鍵、世代、版次、撤回及重送交易維持。                                                                                                                   |
| 3   | Content              | [審核收件匣與 Tools](communication/channel/application/queries/conversation-services/conversation/read-conversation-projections.ts) 只呈現當前可讀來源。通知 畫面提供入口。                                                                       | **拆分遷移**。Resource.Intangible 擁有投影、公開輸出與完成命令，Bootstrap 接入當前授權及分頁，Notifications 提供呈現入口。                                                                               |
| 4   | Content              | [摘要、答覆與附件](operations/resource/ports.md) 依同一用途授權和快照，模型只提供結果。                                                                                                                                                           | **跨域協作**。Resource.Intangible 擁有用途政策、摘要、問答與附件處理狀態。OpenAI 與 LINE 保留技術接入，目的端以自己的命令建立正式事實。                                                                  |
| 5   | Automation           | Repository 以 [來源事件接線](../bootstrap/events/repository-event-bus.server.ts) 交付關閉事實，由來源記錄 Actions Run，Account 決定自身成就。                                                                                                     | **保留來源**。Repository 持有 Issue 關閉與庫內 Actions Run，Account 持有成就。各依已發布事件與交付契約運作。                                                                                             |
| 6   | Automation           | [每日摘要](communication/channel/application/commands/conversation-services/conversation/scheduled-digest.ts) 與 LINE worker 各有訂閱、游標、租約與交付結果。                                                                                     | **保留來源／隨群聊快照移交**。摘要訂閱、游標與來源一起移交 Resource.Intangible。LINE worker 租約屬技術機制。                                                                                             |
| 7   | Automation（已移交） | 同 Owner 跨庫後續工作與成功收據。                                                                                                                                                                                                                 | **已移交 Repository.Issue**。[交易與歷史相容](collaboration/repository/ports.md#跨庫後續工作)涵蓋目的 Issue、編號與收據。一般委派與事件訂閱未啟用。                                                      |
| 8   | Content              | Resource.Information 持有檔案、修訂、原檔及 [固定版本](operations/resource/domain/information/file.ts)，Account [Gist](collaboration/gist/domain/publication/gist.ts) 由 Account 持有。                                                           | **Resource.Information 實作**。檔案模型、用例、來源契約及集合所有權均歸 Resource；Storage 與原交易接線不變。                                                                                             |
| 9   | Content              | [群聊附件](communication/channel/domain/conversation/conversation.ts) 和公告條目使用既有政策期限與來源版本，Repository Wiki／Discussion 使用庫的治理語意。                                                                                        | **保留來源**。群聊解析與 Tool 公告由對話模組按對話政策處理。Repository Wiki、Discussion 屬庫內資源。                                                                                                     |
| 10  | Content              | 獨立保管的 Asset／Revision、保留約束及公告發布。                                                                                                                                                                                                  | **首批接線，進階未實作**。Repository 的 Content 模組擁有獨立純文字公告的發布、固定首版及撤回。一般 Asset／Revision 與跨用途保存仍依 Content 來源章程的生效條件。                                         |
| 11  | Repository           | [Pulse](collaboration/repository/domain/insights/pulse.ts)、[Contribution](collaboration/repository/domain/insights/period.ts)、[Actions 用量](collaboration/repository/application/queries/actions/read-action-runs.ts) 是庫內或個人的來源統計。 | **保留來源**。Repository 統計與 Actions 用量沿用來源口徑與存取。                                                                                                                                         |
| 12  | 組織洞察             | [Organization Insights](../app/widgets/organization/organization-insights.tsx) 供組織頁與 Dashboard 共用。                                                                                                                                        | **畫面彙整**。Repository 與 Project 各自授權。兩份清單都取得後，組織元件依各自的 ID [去重計數](../app/widgets/organization/visible-resources.ts)。                                                       |
| 14  | Content              | [月曆、時間軸與提醒](../app/features/conversation/conversation/conversation-tools.tsx) 呈現 Resource.Intangible 已確認的對話來源，另有 Repository [Milestone](collaboration/repository/domain/milestone/milestone.ts) 期限。Project 維護規劃。    | **跨域協作**。對話模組保有聊天確認日期；Milestone 和 Project 各自管理原始日期，Account 管派送。                                                                                                          |
| 16  | Finance              | [群聊報帳](communication/channel/domain/conversation/conversation-item.ts) 是對話事項。Resource.Information File 保有版次。                                                                                                                       | **保留來源**。群聊報帳由對話模組投影。收據版次由 Resource.Information 提供。                                                                                                                             |
| 17  | Finance              | Expense Claim、核准金額、結算證明、財務摘要。                                                                                                                                                                                                     | **Resource.Financial 實作，進階未實作**。Resource 保留原 Finance Operation 並組合 Financial 用例，以組織歸屬接受費用，在同庫固定收據上按原幣獨立核銷。結算及跨幣小計仍依 Finance 來源章程核定。          |
| 18  | Content              | Repository [Wiki](collaboration/repository/domain/wiki/wiki.ts)、Account Gist、Conversation 摘要／有效引文與帳戶目錄結果。                                                                                                                        | **保留來源**。Wiki、Gist、群聊摘要與引文、帳戶目錄結果各有自己的授權及生命週期。                                                                                                                         |
| 19  | Content              | 可引用的主張、證據驗證、讀取範圍、發布及撤回。                                                                                                                                                                                                    | **Resource.Information 實作**。[Resource.Information 知識條目](operations/resource/ports.md#知識條目)持有來源操作與資料，並管理固定主張的草稿、具名驗證、發布及撤回。同庫 File Revision 失效即停止披露。 |
| 20  | 跨域協作             | Account 名冊、IAM 資格決定、Repository 收件匣收件與派送。                                                                                                                                                                                         | **跨域協作**。Account 保有名冊，IAM 裁定資格，Repository 收件匣維護自己的收件及派送。目的端每次重驗所需資格。                                                                                            |

## 依賴順序

對話模組切換前先核對 IAM 的帳戶名冊及資源現有歸屬，切換用完整快照。Resource.Information 知識條目與 Resource.Financial 費用申請各自核對 Repository 資格及固定檔案版次。Repository.Issue 沿用來源查詢與目的建立操作。組裝與直接匯入見 [Context Map](domain-map.md#context-map上下文關係) 及 [直接映射](context-mapping.json)。

移交時依[變更與驗收](../../docs/development/architecture.md#變更與驗收)比對公開入口、集合所有權與跨域依賴，並核對[運算及交易驗證 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts)。

## 協作通知與個人提醒

- Repository → 協作通知串與關注、群組派送資格；協作通知串與關注、群組派送資格 → notificationThreads 與 repositorySubscriptions；Account → 個人期限提醒與公告已讀。
- 個人期限提醒與公告已讀 → sourceReminderSubscriptions；Notification → 摘要項目選取；Channel → 依會話版本分批入列；協作通知串與關注、群組派送資格 → 通知頁組合各來源公開功能。
- 個人期限提醒與公告已讀 → 通知頁組合各來源公開功能；摘要項目選取與分批入列 → 通知頁組合各來源公開功能。

[Repository](collaboration/repository/CONTEXT.md#協作收件匣與關注) · [Notification](communication/notification/model.md) · [Channel](communication/channel/ports.md)

沿用既有 Operation ID、事件消費者名稱、集合與文件鍵。帳戶及儲存庫清理先在同一交易讀完各自的資料，再一起提交或回滾。[交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/resource-lifecycle.test.ts)

## Phase 5-10 / 5-11

[Decision](../../docs/architecture/adr/0004-governance-collaboration.md). Cut over in source. Preserve IDs, UID keys and transactions. No storage backfill. Revert the consumer and producer changes together on disagreement.

| Decision                                           | Current authority and evidence                                                                                                                                                                                                                        |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity, Authentication, Credential, Session      | IAM binds trusted identities. Provider and session verification stay at the authentication boundary. Reject stale or mismatched credentials before the use case.                                                                                      |
| Account, Organization, Enterprise, Username        | Organization checks stable identity, namespace claims, creation receipts and root versions. IAM retains external binding and deletion coordination.                                                                                                   |
| Membership, Ownership, Team, Affiliation           | Organization checks direct owner continuity, both affiliation endpoints, team hierarchy and generation. Rejoining cannot restore stale authority.                                                                                                     |
| Authorization, Invitation, Role, Grant, Permission | IAM checks expiry and redemption, computes effective roles. Organization writes roster effects and Repository writes source grants within the redemption transaction. Verify retries and concurrent revocation.                                       |
| Gist                                               | IAM → Gist. Compare library version, visibility, capacity and owner. Delete with profile in one commit. See [publication law](../../tests/oracles/gist/publication.oracle.test.ts).                                                                   |
| Repository, Content, Issue, Discussion, Review     | Repository retains source decisions. Content includes announcements. Review owns pull lifecycle. Version control retains branch facts. Insights filters traffic, contribution and pulse at source.                                                    |
| Project, Planning, Scheduling, Tracking, Delivery  | Project retains planned tasks, inclusion, field and view versions and repository links. Repository Actions checks due executions and retry receipts. Delivery records source effects. Neither a saved view nor a schedule grants execution authority. |

## ADR-0003 · Target proposals

Historical pre-cutover baseline. The register above supersedes migrated rows. No writer, schema or route changes here. Current names on the left cover the 39 source modules containing TypeScript. Validate retained facts as well as moves.

| Current owner and modules                                                                                               | Target decision                                                                                  | Blocking evidence before cutover                                                           |
| ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| IAM · identity                                                                                                          | IAM identity                                                                                     | Session expiry, binding conflict                                                           |
| IAM · account, username, relationship                                                                                   | Organization roster, namespace, owner and affiliation. IAM grants. Repository resource policy    | Accept invitation and intended effect atomically. Reject stale grants and last-owner races |
| IAM · group-binding                                                                                                     | Channel pairing                                                                                  | Generation, departure, capability replay, continued activity authorization                 |
| IAM · profile, follow                                                                                                   | Social public presentation and follow                                                            | Separate privacy and authentication settings                                               |
| IAM · achievement, sponsors, gist                                                                                       | Recognition award, Sponsorship commitment, Gist publication                                      | Prove replay-safe award, real benefit obligation or independent revision respectively      |
| IAM · reminder                                                                                                          | Notification schedule                                                                            | Cancel queued reminder and revalidate access                                               |
| Repository · repository, announcement, discussion, issue, issue-relation-graph, label, milestone, version-control, wiki | Repository source content and review. Evaluate personal stars for Social                         | Visibility after transfer, cycle rejection and fixed history                               |
| Repository · actions, location                                                                                          | Repository activity and site. Workforce attendance adjudication                                  | Competing location and access changes in one attempt                                       |
| Repository · contribution, pulse, traffic                                                                               | Source-filtered projections                                                                      | Revoked reader cannot infer hidden counts                                                  |
| Repository · delivery, inbox, subscription                                                                              | Keep source outbox. Notification preferences and inbox. Channel transmission                     | Commit source event plus pending deliveries. Acknowledge effects atomically                |
| Project · project, project-field, project-item, project-view, repository-link, task                                     | Project planning and tracking                                                                    | Replay version conflicts and stale links. Views cannot grant access                        |
| Resource · financial, information, physical                                                                             | Resource balances, fixed evidence, inventory                                                     | Reconcile reversal, revision and reservation                                               |
| Resource · human                                                                                                        | Resource capacity. Workforce attendance, leave and intervals. Payroll only after approved terms  | Preserve qualification and attendance transaction. No automatic wage inference             |
| Resource · intangible                                                                                                   | Resource rights and information. Channel conversation, Notification digest, infrastructure index | Verify evidence withdrawal and distinguish spend, consent and endpoint generation          |

**Storage review.** Compare all current business manifests and messaging separately. The six lineConversationEvidence, lineConversationRevocations, lineConversationSpend, lineConversations, lineGroupInteractions and linePersonalSessions roots and scheduleCalendarEntries require review across Resource and repository persistence. Resolve contracts and contractRevisions retention before any deletion. Record concrete readers, writers, transaction participants, receipt identity and replay scope before changing a manifest. No migration is approved by a string match.

## Phase 5-12 / 5-14

Current source register. Supersedes earlier proposals and historic names in examples. [ADR-0005](../../docs/architecture/adr/0005-operational-boundaries.md) records alternatives. Compare [operation IDs](../../docs/development/operations.md), per-owner collection manifests and [actual direct consumers](context-mapping.json) at each cutover.

| Former authority    | Current authority                                   | Decision and transaction                                                                                                                                                                | Adverse case                                                                                            |
| ------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Resource.Human      | [Workforce](operations/workforce/model.md)          | Shift/calendar editions, observations, absence requests, breaks, movements and reviews. Keep the global open pointer and local record in one commit. Repository authorizes each source. | Competing check-ins, mismatched destination generation, correction by the requester                     |
| Resource.Intangible | [Channel](communication/channel/model.md)           | Collection policy, evidence, confirmed items, revocation, personal sessions and calendar references. Resource caps inference via reserveDailySpend.                                     | Recheck policy and revision after inference. Ignore revoked vector hits. Keep uncertain spend reserved. |
| IAM                 | [Channel](communication/channel/ports.md)           | Account pairing, reverse lookup and generation, group bindings and presence. Read identity through trusted registration, never infer a grant from presence.                             | Duplicate challenge, departure and stale rebind                                                         |
| IAM                 | [Social](engagement/social/model.md)                | Presentation, status lifetime, directional follow and published sponsor links. Keep settings and deletion in the existing profile transaction.                                          | Stale or private status, self-follow, full bookmark set, withdrawn publication                          |
| IAM                 | [Recognition](engagement/recognition/model.md)      | Consume committed closure, recheck profile and create first award by recipient and badge.                                                                                               | Redelivery, lost acknowledgement or missing profile                                                     |
| IAM, Repository     | [Notification](communication/notification/ports.md) | Deadline reminders, versioned read receipts, thread states, Watch rules and subscription records. Recheck access and current generation before marking or delivery.                     | Cancel followed by retry, missing source, stale announcement                                            |
| Resource.Intangible | Notification and Channel                            | Notification decides the digest window and subscription. Channel commits it within the existing conversation document and policy version.                                               | A one-version retry is valid only for identical settings. No second writer.                             |
| Repository          | Repository                                          | Source event, ACL-filtered projections and atomic outbox remain here. Notification computes audience state. Infrastructure executes delivery and retries.                               | A lost acknowledgement cannot undo a source commit or grant access.                                     |

The manifests track physical root stewardship. Profile and sponsor fields use users/accounts, achievements use a nested document. These do not create new roots. Endpoint sessions, group interaction receipts and transport queues have different lifetimes. Collection names, receipt fingerprints, key formats and transport aliases remain stable. Roll back the source batch and its consumers together. Stop on duplicate writes, lost revocation, weakened rejection or changed history.

### Resource decisions

| Classification | Capacity and availability                                               | Allocation and commitment                                                                  | Use and consumption                                                                  | Evidence                                    |
| -------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | ------------------------------------------- |
| Financial      | Budget by scope and generation, net of obligations                      | Budget allocation and accepted obligations                                                 | Expense and disbursement with atomic deduction. Points remain an independent ledger. | Request, approval and receipt               |
| Human          | Personnel and available intervals need an authoritative capacity source | Allocation and release remain targets. A project assignment alone cannot reserve a person. | Workforce observations are inputs to review only.                                    | Source interval, correction and review      |
| Information    | Accessible file or knowledge revision                                   | Pin an approved reference under current rights                                             | Referencing bytes need not consume the source. Recheck withdrawal.                   | Immutable revision and reader authorization |
| Intangible     | Authorized daily inference limit minus reserved use                     | Reject an invalid or excessive reservation before inference                                | Preserve the reservation on unknown outcomes. No carry-over.                         | Daily scope and spend document              |
| Physical       | Owned units, custody and remaining quantity                             | Transfer changes custody. Exclusive reservation still requires an approved conflict rule.  | Return reusable units, deduct actual consumables                                     | Inventory identity and movement receipt     |

### Target-only acceptance gates

- Employment requires an effective employer relationship, terms, effective dates and termination authority. A member or assigned person alone proves none of these.
- Workforce retains scheduled and observed intervals, requests, breaks and corrections separately. Work-time recognition requires approved rules for overlap, disputed breaks, waiting and cross-day intervals. No automatic conversion to payable minutes.
- Payroll requires a versioned compensation agreement, approved work facts, units, rate source, rounding, overtime classifications and corrections. Settlement needs a closed-period and reversal policy. Actual payout needs a separately authorized instrument, receipt, reconciliation and duplicate-payment protection. No payroll writer or payment flow is enabled.
- Sponsorship requires an actual commitment, eligibility, fulfillment and withdrawal rules before enabling Sponsor or Benefit. A published URL, bookmark, star, badge or follow supplies none of these rights.

## Phase 6-7D

account.profile.setInterfaceLocale retained IAM transport. Social.Profile → Platform.Preference.Localization takes the private value and subject decision. No previous registered invariant existed for this intent. preference.subject-locale → PREF-LOCALE-01 verifies the decision. The users document, transaction, session header and pinned delivery remain unchanged. Compare accepted, rejected, missing and failed writes. The [live session scenario](../../tests/e2e/preference.spec.ts) supersedes [archived browser evidence](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/i18n.spec.ts) for the write. Public projection privacy remains a separate check. See [ADR](../../docs/architecture/adr/0007-platform.md).
