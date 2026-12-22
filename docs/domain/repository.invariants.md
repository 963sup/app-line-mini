# 儲存庫與協作 · 不變量與驗收

驗收反例：相同編號的工項位於不同儲存庫時，只允許改動已授權的目標。

[模組清冊](README.md) · [領域模型](repository.model.md) · [不變量](repository.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

<a id="rules"></a>

## 決策條件

### Boundary review

- **MUST** Identify the collaboration fact that changes and apply the [Repository domain decisions](#domain-rules). Distinguish work state, source relationships, publication and accepted observations from their downstream uses.
- **MUST NOT** Treat a source reference as ownership of the plan, evidence or resource it identifies.
- **SHOULD** Compare two independent consumers of one source fact. Changing one consumer's decision should leave the source and the other consumer intact unless a joint invariant requires otherwise.

### Ownership and containment

- **MUST** Own collaboration, grants, Issue state, announcements and the decision to adopt evidence. Obtain group message evidence from Channel under the [Domain Map](../../src/contexts/domain-map.md). Consume IAM eligibility and Resource file revisions through admitted contracts. Never copy roster or file authority.

- **MUST** Distinguish stable identity, container, Owner and eligibility. Define how creation, transfer, archival, restoration and deletion affect references, grants and historical reads. Verify stale generations after handover.
- **MUST NOT** Use a name or location as permanent identity or acquire related resources through containment.
- **MUST** Test actual Owner, current read eligibility, archival and reread after transfer when changing repository resources; resolve repository-local numbers in the correct namespace.

### Workflow and deferred operations

- **MUST** Separate definitions, triggers, runs, attempts, operation intents and source outcomes. Specify retry, cancellation, failure and compensation behavior. Verify partial completion when a later source refuses an operation.
- **SHOULD** Trace each attempt to its own result and the independent source result.
- **MUST** Reuse source events and consumer transactions for new cross-context reactions; verify atomic business commit and pending work, and no duplicate effect from replay of the same event.
- **MUST** Recheck owner generation, source access and receipt identity on deferred work. Preserve the current scope through task creation and terminal writes. [Scheduled operations](../../src/contexts/collaboration/application/repository-appointment.command.ts)
- **MUST** Keep Workflow, Run and Attempt in [Actions](repository.model.md#domain-actions-cases). A trigger or Run result cannot authorize or replace a source Operation.

### Work, relationships and collaboration

- **MUST** Separate work intent, execution, assignment, labels, discussion and completion criteria. Specify when closure, cancellation and reopening are legal. For each parent, dependency, duplicate, reference or derivation link, define direction, cardinality, uniqueness, cycle policy and loss of either endpoint.
- **MUST** Distinguish participation, proposal, review, decision and adoption. Record the deciding actor, subject, source and conditions. Verify that removing a reference leaves the source intact.
- **MUST NOT** Infer management rights from participation, adoption from discussion, staffing from assignment, or settlement or acceptance from closure. Relationships cannot transfer ownership or grant read access.
- **MUST** Keep graph commands and Ports in issue-relation-graph and individual Issue state in issue; preserve named direction, authorization and graph version when changing cross-repository endpoints.
- **MUST** Allocate destination Issues and repository-local numbers through existing Repository creation transactions; cross-context use cases independently determine eligibility and commit outcomes.
- **MUST NOT** Duplicate source writes or permission evaluation.

### Content and revision

- **MUST** Define revision, publication, withdrawal and historical access separately. Verify fixed references after edits and access changes. **MUST NOT** Substitute the latest content for a decision's fixed revision.
- **MUST** Keep evidence relationships in Issue; obtain files, fixed revisions and file existence through named Resource.Information entry points.
- **MUST** Separate Issue content revision from work-state and comment versions; preserve original creation intent across later edits, and record actual accepted changes without reconstructing history. [留言變更](../../src/contexts/collaboration/domain/repository-comment-history.entity.ts)統一作者、管理者、刪除與版本判定；Discussion 仍拒絕改寫已採納答案及關閉討論，兩者各守既有本文驗證契約。

### Activity, observation and subscription

- **MUST** Distinguish requests, results, events, Activity records and evidence. Trace evidence to its subject, origin and scope. Separate occurrence time from recording time.
- **MUST** Separate subscription intent, delivery eligibility, delivery result and read state. Recheck disclosure at delivery and read time. Verify that revocation prevents disclosure through notifications and statistics.
- **MUST NOT** Grant access through subscription or undo a source decision because an Activity projection failed.
- **SHOULD** Define the effect of late, duplicate and out-of-order events on counts and delivery.
- **MUST** Leave planning to Project, principal eligibility to IAM and operational input decisions to Resource. Verify each source result independently of the Repository entry point.
- **MUST** Route Repository.Action intents through named source operations. Map authorized results into Repository.Activity and aggregate only facts visible to the current viewer.
- **MUST NOT** Reimplement resource decisions in Repository or treat a request, projection or Workflow Run as proof of resource use.

### Scoped collaboration constraints

- **MUST** Read and apply [Issue follow-up and Activity constraints](repository.model.md#model) for relevant operations and consumers regardless of edit location.

- **MUST** Apply [inbox and group delivery constraints](repository.model.md#model-40) for notification changes.

- **MUST** Apply [Content](repository.model.md#model-41) and [group evidence constraints](repository.model.md#model-42) to relevant collection, disclosure and retention decisions.

### L3 authority review

- **MUST** Apply [Collaboration](../../src/contexts/collaboration/AGENTS.md) alongside the current charter. Retain repository visibility, issue graph integrity and immutable source occurrences.
- **MUST NOT** Derive recipient preferences from publication or move pending source deliveries independently.
- **SHOULD** Replay a closed issue after the observer loses access.

<a id="ports"></a>

## 契約與驗收

### 邊界決策與拒絕語意

| 操作語意 | 所需依據                   | 成立結果       | 拒絕或重送             |
| -------- | -------------------------- | -------------- | ---------------------- |
| 修改工作 | 操作者、來源與預期版次     | 接受後的新版本 | 過期或無權不得寫入     |
| 採納公告 | 管理者、證據版本、來源資格 | 獨立公告       | 撤回的證據不得重新採納 |
| 查詢活動 | 讀者與來源作用域           | 可見活動及計數 | 移轉後重新檢查歸屬     |

表內為契約語意索引。下列具名操作保留發布識別、方向和相容格式。外部依賴由[章程](repository.model.md#scope)指定來源。驗收以來源重讀、授權失效與重送後效果為準。

### 操作追溯與驗收

- repository.issue.create → 附 sourceBlock？；附 sourceBlock？ （有）→ 僅限具有分類權限者；僅限具有分類權限者 → 以 branch、commitId、documentId、blockId 定位。
- 以 branch、commitId、documentId、blockId 定位 （首次建立且來源過期或空白）→ 拒絕；以 branch、commitId、documentId、blockId 定位 （來源納入建立意圖）→ 首次建立與標籤指派同一交易；repository.issue.create （重送）→ 不重新取得標籤。
- 附 sourceBlock？ （無）→ 一般建立意圖。

操作以當前來源庫及 actor 查權，公開標題、具名摘要與完整來源各依自己的查詢。建立意圖的收據、修改的版本檢查、事件的訂閱確認有不同用途。回應遺失按該用例的識別與來源對帳；禁止盲目用新 requestId 重建。

| 能力與用例          | 操作者、資源、授權及狀態效果                                                                                               | 模型／用例、入口或 Port                                                                                                                                                                                                    | Adapter／組裝與驗收                                                                                                    |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 群組簽到簽退        | 重驗組織、歸屬世代及活動權限，依事件去重。                                                                                 | [群組打卡](../../src/contexts/communication/application/channel-group-check-in.command.ts) · [授權](../../src/contexts/communication/application/channel-resolve-line-resource.query.ts)                                   | [接線](../../src/bootstrap/operations/line-messaging/line-messaging-line-group-interaction.server.ts)                  |
| 容器、可見性與移轉  | 操作者同時管理來源與目的 Owner，交易重驗歸屬與版本。移轉保留資源身分，撤銷舊授權。                                         | [transfer-repository](../../src/contexts/collaboration/application/repository-transfer-repository.command.ts) · [契約](../../src/contexts/collaboration/contracts/repository-transfer-repository.contract.ts)              | [接線](../../src/bootstrap/dependencies/repository/firestore/repository-main.server.ts)                                |
| 庫授權              | 管理者按版本調整直接或團隊授權，inspect 與異動範圍一致。IAM 核銷沿用邀請人與來源版本，未指定角色時只授予摘要讀權。         | [授權政策用例](../../src/contexts/collaboration/application/repository-access-policy.command.ts) · [契約](../../src/contexts/collaboration/contracts/repository-manage-access-input.schema.ts)                             | [接線](../../src/bootstrap/dependencies/repository/firestore/repository-access.server.ts)                              |
| Issue、留言與事件   | 具來源資格者依庫內編號操作；建立／留言依 requestId，狀態命令依 expectedVersion，只有已成立的指派或關閉觸發相應訂閱。       | [manage-issue](../../src/contexts/collaboration/application/repository-manage-issue.command.ts) · [契約](../../src/contexts/collaboration/ports/outbound/repository-manage-issue.out-port.ts)                              | [接線](../../src/bootstrap/dependencies/repository/firestore/repository-issue.server.ts)                               |
| 工作依賴與證據      | 管理者檢查關係兩端及圖中循環，證據須定位有效同庫 File Revision，連結不複製內容。                                           | [manage-issue-relations](../../src/contexts/collaboration/application/repository-manage-issue-relations.command.ts) · [契約](../../src/contexts/collaboration/contracts/repository-manage-issue-relations-input.schema.ts) | [接線](../../src/bootstrap/operations/repository/issue/repository-manage-issue-relations.server.ts)                    |
| 分類與期限          | 具權限的庫管理者維護庫內標籤與里程碑。指派前查目標歸屬；過期版本不得覆寫。                                                 | [manage-milestones](../../src/contexts/collaboration/contracts/repository-application.api.ts) · [契約](../../src/contexts/collaboration/contracts/repository-manage-milestones-input.schema.ts)                            | [接線](../../src/bootstrap/dependencies/repository/firestore/repository-classifications.server.ts)                     |
| 討論與答案          | 有來源資格者在指定分類發文／回覆；採納必須是該討論可用的答案。轉 Issue 時重送只對應一次建立。                              | [manage-discussions](../../src/contexts/collaboration/application/repository-manage-discussions.command.ts) · [契約](../../src/contexts/collaboration/contracts/repository-manage-discussions-input.schema.ts)             | [接線](../../src/bootstrap/dependencies/repository/firestore/repository-discussions.server.ts)                         |
| Wiki 修訂與重新命名 | 管理者對授權庫中的穩定頁面提交內容或名稱，過期修訂須重讀。                                                                 | [revise-wiki](../../src/contexts/collaboration/contracts/repository-application.api.ts) · [契約](../../src/contexts/collaboration/contracts/repository-wiki-revise-wiki.contract.ts)                                       | [接線](../../src/bootstrap/dependencies/repository/firestore/repository-wiki.server.ts)                                |
| 星標及私人清單      | 登入者設定本人與可讀庫的唯一關係；相同意圖重送後星數維持一致。                                                             | [set-star](../../src/contexts/collaboration/application/repository-set-star.command.ts) · [契約](../../src/contexts/collaboration/ports/outbound/repository-set-star.out-port.ts)                                          | [接線](../../src/bootstrap/dependencies/repository/firestore/repository-stars.server.ts)                               |
| 活動與物理圍籬      | 個人庫擁有者或有讀權的組織成員為本人簽到簽退。全域 User 指標、場次、收據與事件一起提交；撤權後限制紀錄與座標讀取。         | [check-out](../../src/contexts/operations/domain/workforce-attendance-participation.aggregate.ts) · [契約](../../src/contexts/operations/contracts/workforce-activity.schema.ts)                                           | [接線](../../src/contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-attendance.server.ts) |
| 活動洞察與貢獻      | 觀看者按當下庫讀權及期間取得來源統計；缺少來源建立資料的 Issue 不納入個人貢獻。                                            | [period](../../src/contexts/collaboration/domain/repository-insights-period.vo.ts) · [契約](../../src/contexts/collaboration/adapters/inbound/functions/repository/contribution/read-contributors.functions.ts)            | [接線](../../src/bootstrap/operations/repository/contribution/repository-read-contributions.server.ts)                 |
| Actions、Run 與用量 | 讀者查當前可見庫及 Workflow 目錄，用例傳入公開 Workflow 清單與七天區間，Adapter 在同一讀取交易驗權與計數；查詢無狀態寫入。 | [read-action-runs](../../src/contexts/collaboration/application/repository-read-action-runs.query.ts) · [契約](../../src/contexts/collaboration/contracts/repository-actions-read-actions-usage.contract.ts)               | [接線](../../src/bootstrap/dependencies/repository/firestore/repository-action-run.server.ts)                          |

### 資源與具名能力

本表按現行 Operation ID 的 resource 段分組，而非新增根集合或 CRUD。來源權威依 [模型](repository.model.md#model)；完整 action、輸入輸出及 HTTP/RPC 入口以[現有 Operation 清冊](../development/operations.md)為準。個別資源可共用一個提交邊界，但其身分、版本與來源政策不互換。

| Resource／Operation resource 段（既有）                                                        | Capability／事實權威                                                                                                                                          |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| repository、readPublicRepositorySummary、people                                                | Repository 容器、摘要、名稱、設定、可見性與所有權；people 為來源關係的授權查詢。                                                                              |
| accessPolicy、basePermission、directAccess、directRole、teamGrant                              | Repository 直接授權、團隊授權與 Account 的組織基礎權限事實；IAM 決定有效資格。                                                                                |
| issue、issueComment、issueCommentReaction、issueEvidence、subIssue、issueDependency            | Repository 工作、留言、反應、固定證據引用及具名工作關係；Resource.Information 持有被引用版次。                                                                |
| discussion、discussionCategory、discussionAnswer、discussionComment、discussionCommentReaction | Repository 討論、分類、回覆、採納關係與反應。                                                                                                                 |
| label、labelAssignment、milestone、milestoneAssignment、wiki                                   | Repository 分類、期限、指派與 Wiki 內容修訂；各自版本及有效關係。                                                                                             |
| activity                                                                                       | Workforce 持有簽到簽退紀錄、User 全域唯一配對指標及圍籬判定；Repository 僅持有來源歸屬、地點／圍籬設定。未配對紀錄不阻止封存與移轉，歷史歸屬保持不變。        |
| versionControl、versionContent、branch、commit、tag、fork、pullRequest                         | Repository 版本化資料、不可變提交、具名指標、衍生譜系、提案與審查；Push、Merge 是具名轉移。                                                                   |
| workflow、actionRun、read-actions-usage                                                        | Repository 庫內流程及 Run，投遞嘗試為執行事實；用量是查詢。                                                                                                   |
| star、starList                                                                                 | Repository 收藏關係及私人分類；非來源授權。                                                                                                                   |
| pulse、contribution、community、dependency、traffic                                            | 來源事件、工作關係、版本及日內觀測所形成的查詢；Traffic 的觀測命令保存觀測事實，不賦予讀權。                                                                  |
| Content、Watch                                                                                 | 本域維護 Announcement 與 Watch。Conversation 由 Channel 維護。                                                                                                |
| 跨域資源                                                                                       | Resource.Information 維護 File 與知識條目，Resource.Financial 維護財務事實。Project 持有 Item／Link，IAM 持有群組綁定。容器授權與具名協作不移轉其事實所有權。 |

有 required subject 的討論、分類、Wiki 及 Issue 證據入口共用[來源作用域接線](../../src/bootstrap/operations/repository/repository-access.server.ts)，由可信 Actor 解析庫 ID、Owner、資格版本及歸屬世代；具名用例仍決定動作，Adapter 在來源交易重驗。Issue 證據以同一觀測世代寫入，避免移轉後又回到原 Owner 時接受舊意圖。

[本人通知](../../src/contexts/operations/application/workforce-private-activity.handler.ts)先驗證事件與私訊意圖，派送前以同一份快照重查來源、原收件人及同意時間，再檢查有效帳號及 Bot。[預約](../../src/contexts/collaboration/application/repository-appointment.command.ts)使用同次 Scope 呼叫 Project。明確拒絕寫入終態，未知結果回滾並保留待處理紀錄。

Issue detail 依當前 Owner、Repository ID 及庫內編號在來源讀取交易定位；證據及關係按該 Issue ID 縮小查詢，不再把完整 Issue 清單傳至 Bootstrap 過濾。清單投影、歷史、跨庫關係及來源讀權維持原契約。

### 對應的讀取與修改入口

- 工作與討論各自重查來源權限。可從[列 Issue](../../src/contexts/collaboration/application/repository-list-issues.query.ts)、[列討論](../../src/contexts/collaboration/application/repository-read-discussions.query.ts)回查來源模型與關聯；核對來源範圍與管理旗標。核對參與者、計數與排序。
- [維護 Label](../../src/contexts/collaboration/contracts/repository-application.api.ts)、[讀 Label](../../src/contexts/collaboration/application/repository-read-labels.query.ts)與[讀 Milestone](../../src/contexts/collaboration/application/repository-read-milestones.query.ts)沿用庫內分類 Adapter。標籤可同時多選，里程碑採單一指派。
- [Wiki 改名](../../src/contexts/collaboration/application/repository-rename-wiki.command.ts)與[Wiki 讀取](../../src/contexts/collaboration/application/repository-read-wiki.query.ts)分別處理路徑和內容；涵蓋名稱衝突及舊定位。[星標查詢](../../src/contexts/collaboration/application/repository-read-stars.query.ts)依觀看者讀權過濾，各人的清單名稱只對本人顯示。

**Issue 關係模組的拆分驗收。** 保留既有 `manage-issue-relations` 入口；測跨庫改掛時舊父項、新父項與子項的權限，兩筆同時掛接只能形成一個父項。失敗後重讀圖與來源 Issue，不能留下半次改掛。測試應走現行寫入 Port，保留按關係種類競爭的交易。

**模組接線。** [關係圖寫入 Port](../../src/contexts/collaboration/ports/outbound/repository-manage-issue-relations.out-port.ts)接收端點及關係意圖。[圖規則](../../src/contexts/collaboration/domain/repository-issue-relation-graph-issue-relations.service.ts)由 [Repository 持久化契約](../../src/contexts/collaboration/contracts/repository-persistence.api.ts) 匯出。[交易組裝](../../src/bootstrap/operations/repository/issue/repository-manage-issue-relations.server.ts) 接入[寫入端](../../src/contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-relations.server.ts)，在同次交易重驗端點資格、讀取同種邊並提交圖版本。對外 Operation 仍以既有 Issue 路徑接入。

[來源協作契約](../../src/bootstrap/operations/repository/repository-collaboration.server.ts)提供具授權 Repository 快照、固定 File Revision、來源 Issue 結果及建立能力。渠道範圍查詢提供來源事實，由各消費者決定相應資格。

討論、標籤、里程碑、Wiki 與 Issue 證據共用[庫範圍查詢](../../src/contexts/collaboration/application/repository-read-operation-scope.query.ts)。身分不符即拒絕，沒有讀權與不存在同樣回傳 `not-found`。成功後才綁定讀寫能力，交易仍須重驗角色與歸屬世代。Issue 連結與解除證據都在該次交易由 [Resource.Information](../../src/contexts/operations/adapters/outbound/persistence/resource/firestore/resource-file-references.server.ts)核對固定版次、檔案與庫。清單、詳情及關聯圖使用相同的 [pinnedRevision](../../src/contexts/operations/adapters/outbound/persistence/resource/firestore/resource-file-references.server.ts) 查詢。歷史關係與原版次的檔案識別不相符時略過該證據，讀取不得改寫歷史列。

角色欄位依 [IAM 角色契約](../../src/contexts/governance/contracts/iam-public.api.ts) 驗證。Repository 的[角色接點](../../src/contexts/collaboration/contracts/repository-role.schema.ts)供授權輸入與寫入 Port 共用，[直接角色規則](../../src/contexts/collaboration/domain/repository-grants.policy.ts)以 permitsDirectRole 經 [Application 契約](../../src/contexts/collaboration/contracts/repository-application.api.ts)提供 IAM。個人庫只接受 write，組織庫接受已驗證的角色。Repository 在核銷交易重驗來源資格與版本並提交指派。

來源查詢與授權由 Bootstrap 在綁定交易中組裝。 [群組綁定契約](../design/line/SPEC.md)

[管理命令](../../src/contexts/collaboration/application/repository-manage-repository.command.ts)依[消費端能力](../../src/contexts/collaboration/ports/outbound/repository-manage-repository.out-port.ts)驗證操作目標、取得 IAM 的當前寫入資格及版本。更名、封存、解除封存與刪除要求 Owner。刪庫遇保留的檔案、公告或財務事實即停止。在同一交易嘗試讀完全部依賴後，才解除專案連結與訂閱。[目錄](../../src/contexts/collaboration/application/repository-list-repositories.query.ts)在帳戶入口不可用時仍查單庫直接授權，不得據此建立新庫。

地址與描述更新經 [Repository 用例](../../src/contexts/collaboration/application/repository-update-repository-metadata.command.ts) 判定。請求指定的 Owner 必須與來源一致，操作者須具 Maintain 資格。封存或交易條件失效回傳衝突。新設定表單固定 governanceVersion；寫入交易核對 expectedVersion 與當前權限。既有未帶版本客戶端維持相容。[Bootstrap 接線](../../src/bootstrap/operations/repository/repository/repository-repositories.server.ts)

### 資料版本控制

[Create Repository](../../src/contexts/collaboration/application/repository-create-repository.command.ts) 經 [RepositoryCreationPort](../../src/contexts/collaboration/ports/outbound/repository-create-repository.out-port.ts) 接收完整領域建立計畫，普通庫、Fork、Template 共用容器、名稱及版本狀態原子儲存入口。新建 Repository 與唯一預設 main 原子成立，Branch 讀取回傳 null HEAD，Commit 清單回傳空集合；未知 Branch 或單筆 Commit 仍回查無資料。所有 Push 及顯式初始化透過同一 [Domain Commit Transition](../../src/contexts/collaboration/domain/repository-version-state.aggregate.ts) 重驗原分支與資格，保留分支建立事實；不推測舊容器歷史。

[具名命令](../../src/contexts/collaboration/contracts/repository-version-control-manage-version-control.contract.ts)包括初始化、分支生命週期與保護、Push、Tag、Fork 與同步、PR 建立／更新／審查／留言／關閉／重開／更新來源與合併、Topics／Properties／Template；[讀取契約](../../src/contexts/collaboration/contracts/repository-version-control-read-version-control.contract.ts)提供同一有界、授權後的版本工作區。各操作經[應用用例](../../src/contexts/collaboration/application/repository-manage-version-control.command.ts)或[查詢](../../src/contexts/collaboration/application/repository-read-version-control.query.ts)組合純 Domain，沿[交易 Port](../../src/contexts/collaboration/ports/outbound/repository-store.out-port.ts)與[原生 Firestore Adapter](../../src/bootstrap/dependencies/repository/firestore/repository-version-control.server.ts)共用庫授權、名稱保留及一致性交易。

[公開 Workflow](../../src/contexts/collaboration/application/repository-manual-workflow.command.ts) 以 [交易 Port](../../src/contexts/collaboration/ports/outbound/repository-manual-workflow.out-port.ts) 與 [持久化接線](../../src/bootstrap/dependencies/repository/firestore/repository-manual-workflow.server.ts) 原子保存真實 Run、Attempt、收據及排隊；REST 與驗收見 [API 清冊](../../src/interfaces/routes/api/README.md) 與 。

[編輯 Issue](../../src/contexts/collaboration/application/repository-edit-issue.command.ts) 與 [消費方 Port](../../src/contexts/collaboration/ports/outbound/repository-edit-issue.out-port.ts) 使用共享 UnitOfWork；PATCH 接受 expectedContentRevision、title、body，獨立於 lifecycle 命令。來源授權、歷史、事件、待投遞原子提交。

<a id="ports-6"></a>

### 跨庫後續工作

[契約](../../src/contexts/collaboration/contracts/repository-issue-follow-up.contract.ts)保留 `POST /api/automation/follow-ups`、`automation.followUp.read`、`automation.followUp.run` 和既有回應。由[組裝入口](../../src/bootstrap/operations/repository/issue/repository-follow-up.server.ts)以同一 TransactionScope 串接 Account／IAM、兩端讀取、[用例](../../src/contexts/collaboration/application/repository-run-follow-up.command.ts)、目的 Issue 編號與建立、[收據 Port](../../src/contexts/collaboration/ports/outbound/repository-follow-up-store.out-port.ts)及[持久化](../../src/contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-follow-up.server.ts)。

簽退與 `finance-checkout` 待投遞工作共同提交。已有企業歸附的新簽退在 [CheckInOutEvent](../../src/contexts/operations/contracts/workforce-activity.schema.ts) 固定簽到及簽退時間、庫世代與企業歸附世代。事件不含位置或給付決定。MINI App 和 LINE 共用來源，歷史事件不補送。[訂閱](../../src/bootstrap/events/bootstrap-repository-event-bus.server.ts)

<a id="ports-7"></a>

### 協作通知與群組派送

[收件匣查詢](../../src/contexts/communication/application/notification-read-inbox.query.ts)按讀者逐頁解析可見來源。設定命令提交所選欄位的目標值；取消／重新訂閱之間的舊事件不能重新開啟 Thread。來源刪除時以同一 TransactionScope 交給 Notification 收件匣清理，提交失敗時一起回滾。

Inbox、未讀篩選與 Dashboard 使用同一讀取操作。讀取、計數及狀態異動都先以通知串的庫識別做候選查核，再由 Repository 核對來源資源實際歸屬與當前讀權。Dashboard 未讀數採用已授權的第一頁，只有存在續頁時才顯示下限。

| 能力與用例       | 操作者、資源、授權及狀態效果                                                                                            | 模型／用例、入口或 Port                                                                                                                                                                                                               | Adapter／組裝與驗收                                                                                |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 個人收件匣與狀態 | 登入收件者依 Thread ID 查閱／設定 read、saved、done、subscribed，批次操作逐筆驗當前資格。來源移除後計數及明細一起失效。 | [set-notice-state](../../src/contexts/communication/application/notification-set-notice-state.command.ts) · [契約](../../src/contexts/communication/contracts/notification-inbox-set-notice-state.contract.ts)                        | [接線](../../src/bootstrap/dependencies/repository/firestore/repository-inbox.server.ts)           |
| 更新指派通知     | 消費者依指派內容、收件者及當下讀權更新個人 Thread。重送不得重設已讀或重開舊版。                                         | [用例](../../src/contexts/communication/application/notification-receive-issue-assignment.handler.ts) · [Port](../../src/contexts/communication/ports/outbound/notification-issue-assignment.out-port.ts)                             | [接線](../../src/bootstrap/operations/repository/repository-receive-issue-assignment.server.ts)    |
| 庫訂閱           | 有當前讀權的收件者只可讀寫自己的訂閱。重送開啟沿用 since，撤銷後重新查詢。                                              | [repository-subscription](../../src/bootstrap/operations/repository/subscription/repository-subscription.server.ts) · [契約](../../src/contexts/communication/contracts/notification-subscription-set-subscription.contract.ts)       | [接線](../../src/bootstrap/dependencies/repository/firestore/repository-subscription.server.ts)    |
| 派送群組通知     | 系統消費 IssueClosed。公開、未封存的組織庫還須有有效綁定、能力及在席；排入與派送各查一次。                              | [line-group-issue-closed](../../src/contexts/communication/application/notification-line-group-issue-closed.handler.ts) · [契約](../../src/contexts/communication/ports/outbound/notification-group-notification-sources.out-port.ts) | [接線](../../src/bootstrap/operations/line-messaging/line-messaging-line-group-delivery.server.ts) |

**派送政策驗收。** 在工作排入後、傳送前停用群組能力或換綁 Repository，舊工作應停止。個人同一來源 Issue 的 Thread 和 Watch 可按各自生命週期重讀。

[清理用例](../../src/contexts/communication/application/notification-prepare-inbox-removal.command.ts)讓帳戶刪除一併移除本人的通知串、訂閱與提醒。刪庫只清理該庫訂閱與提醒。兩者都在來源交易完成讀取後才寫入，舊嘗試的清理回呼失效。

[協作來源查核](../../src/contexts/collaboration/application/repository-read-collaboration-source.query.ts)以同一個 TransactionScope 核對議題、討論或合併請求與所屬庫。刪除帳戶時，[清理計畫](../../src/contexts/collaboration/application/repository-prepare-account-removal.command.ts)先讀齊星號、指派及直接授權，再一併套用。任一版本無法推進便停止清理。

**模組接線。** 收件匣接線先在讀寫交易核對各筆收件者及來源可見性，再使用 Thread 規則計算旗標 Patch。技術 Adapter 維持現有資料格式。

群組 Issue 關閉事件的入列與重送資格由 Repository 群組派送接線管理。Account 提供綁定定位、歸屬世代、啟用狀態及能力時點。確認在席使用群組識別與捕捉時間。Repository 提供關閉及當前群組派送的來源庫資格，使用 Organization 的歸屬識別與來源可見性、封存狀態；Notification 不另判斷來源庫歸屬。

[Issue 新提及](../../src/contexts/communication/application/notification-receive-issue-mention.handler.ts) 透過 [Port](../../src/contexts/communication/ports/outbound/notification-issue-mention.out-port.ts) 重查每位接收者來源讀權，批次先讀後寫；Thread 效果與消費確認同筆提交。

[Discussion 提交](../../src/contexts/collaboration/application/repository-manage-discussions.command.ts)與交易內的資格查核使用[同一角色規則](../../src/contexts/collaboration/domain/repository-discussion.aggregate.ts)。Issue 與 Discussion 分別核對來源歸屬，Discussion 另排除已撤回的公告。兩者共用[留言參與者分頁](../../src/contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-comment-participants.server.ts)。只取事件發生時已存在且協作版本早於事件的留言，缺少版本的舊留言以時間判定。游標依掃描的最後一筆推進，即使整頁沒有符合的作者也要接續。

[協作消費](../../src/contexts/communication/application/notification-receive-collaboration.handler.ts) 透過 [Port](../../src/contexts/communication/ports/outbound/notification-collaboration.out-port.ts) 分頁查取來源參與、訂閱及 Watch 候選，核對來源讀權後在同筆交易更新 Thread 與待投遞游標。[Watch 用例](../../src/contexts/communication/application/notification-manage-watch.command.ts) 依政策及原有訂閱關係寫入。

批次開立逐筆使用 `repository.issue.create`。在目前操作者與庫的請求命名範圍內，批次請求鍵固定包含分支、提交、文件與位置。個別開立仍允許同位置有多張不同意圖的 Issue。每次結束重讀結果，尚未確認的原位置可按相同識別重試。

`repository.versionControl.suggestSteps` 使用 [版本讀取 Port](../../src/contexts/collaboration/ports/outbound/repository-store.out-port.ts) 兩次短交易，交易間由具名推論 Port 只傳送選定列（上限 512 字元）。費用與屬性等非工作列不產生候選。成功回傳分類和至多八個不同摘錄。資格不足、版本失效、服務不可用或結果無效均不寫入。Issue 關係的可選 `closeReason` 為鄰點當次結案原因，null 代表開啟，省略代表未知。

同庫歷史參考重讀版本、標籤與議題。僅在已授權的當前版本及來源提交可核對原模板、文字與副本標籤時提供標題及來源編號。各讀取獨立，建議僅供參考。建立沿用既有提交與授權檢查。專案圖讀取由來源端驗證端點及證據，沿用專案交易與[讀取上限](project.invariants.md#ports)。

### 活動操作追蹤

從 [ActivityInput](../../src/contexts/operations/contracts/workforce-activity.schema.ts) 或 [群組命令](../../src/contexts/communication/application/channel-group-check-in.command.ts) 追至 [Firestore 交易](../../src/contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-attendance.server.ts)。先核對本人、庫與世代，再核對收據、設定及配對。讀取與寫入分別授權。

分別驗證全域指標、定位證據、延遲及重送。缺少案例時按 [驗收矩陣](repository.model.md#cases-6) 補測。新增意圖前先定義具名輸入、結果、錯誤、可見性及訂閱者，禁止沿用 Workflow Run 作為活動收據。

### 網址名稱與顯示名稱

[帳戶名稱](organization.model.md#domain-username-cases-1)與儲存庫名稱構成正式網址。可作為網址的名稱優先於獨立 Slug。更名或移轉時在同一交易保留舊位置到穩定 ID 的對應，重新驗證現行名稱、擁有者與權限。新儲存庫取得舊名後，現行名稱優先。業務關聯持續儲存穩定 ID。Issue 關聯接受同站的 ID 路徑、已授權的名稱路徑及同庫編號。解析成功後仍由關聯命令核對兩端權限。LINE 群組通知沿用穩定 ID 連結，避免訊息依賴日後可能變更的名稱。

### Content 操作與 Port

獨立文字公告 （read）→ 具來源完整讀權者可讀已發布公告；獨立文字公告 （publish 或 withdraw）→ 來源庫個人本人或組織直接 Owner。

按範圍讀與寫公告的交易 Store。Bootstrap 注入 Repository 與 IAM 資格。

直接 Tools 的清單與單筆讀取沿用公告的發布狀態，修訂經同一 Content 用例檢查管理資格、封存與當前版次。撤回後保留記錄，停止披露。

#### 公告集合查詢

公告集合查詢 `feed` 接受至多 30 筆明確公告引用，在同一快照依來源完整讀權及歸屬世代讀取個人庫與組織庫。Content 保留首次引用順序並去重；撤回後停止披露。

#### 群聊與證據

來源規則與驗收見 [Channel](channel.invariants.md#ports-2)。Repository 僅裁決來源資格及公告採納。

### 來源權限與 Issue 參與契約

[權限組合](../../src/contexts/collaboration/contracts/repository-permission.schema.ts)透過 IAM 公開契約取得角色與來源，將同一份庫快照交給來源政策。[持久化契約](../../src/contexts/collaboration/contracts/repository-persistence.api.ts)提供 effectiveRepositoryPermission、canReadRepository 和 listIssueParticipants。舊參數 directReaders 不影響完整讀權。[用戶端契約](../../src/contexts/collaboration/contracts/repository-client.api.ts)提供 isAssignedTo。交易內沿用原讀取快照，不增加獨立查詢或寫入。

<a id="domain-rules"></a>

## Repository · Operations and observations

### Work and relationship decisions

- **MUST** Keep the rules for Issue parentage and dependencies under Repository authority. Check the applicable parent limit, direction, graph version and cycle policy for each edge kind. IAM supplies actor eligibility. A change of parent must preserve a valid graph across both endpoints.
- **MUST NOT** Apply parent cardinality to dependency edges by analogy or let a valid grant establish that a proposed edge is legal.
- **SHOULD** Try two individually legal edges that form a cycle together. Recheck the committed graph and version after a conflicting write.

- **MUST** Let the [Repository model](repository.model.md#model) determine Issue identity, repository-local numbering, state, and evidence relationships. Verify that two Projects referencing the same Issue share its source state while retaining their own planning fields.

### Publication and adoption

- **MUST** Verify adoption against the selected evidence version and withdrawal against the publication identity. Distinguish a Discussion announcement from an independently versioned announcement by its publisher, revision history and withdrawal effects.
- **MUST NOT** Treat a Discussion closure as withdrawal of another publication or a new revision as approval of changed evidence.
- **SHOULD** Replay adoption after a revision or revocation. Check the original reference and current disclosure separately in detail, feed and inbox.

### Execution and observations

- **MUST** Distinguish operation intent, execution records, accepted observations, and resource use. Use a successful Run with a rejected or unknown source outcome as a counterexample; verify that it cannot establish resource use, financial approval, or Issue completion.
- **MUST** For location and participation observations, check the active [Activity](#domain-activity-rules) rules and the activation limits for [Action](#domain-action-rules) and [Geofence](repository.invariants.md).

### L4 and L5 acceptance

- **MUST** Name the model that rejects an invalid transition and the facts that must share its commit. Retain repository visibility, issue graph integrity and immutable source occurrences.
- **MUST NOT** Introduce a second decision in a mapper or read model.

<a id="domain-action-rules"></a>

## Repository / action

- **MUST NOT** Treat a candidate design as an active source. Current responsibility belongs to [Activity](repository.model.md#domain-activity-cases). See the [charter](repository.model.md#scope-40) for the applicable scope.

## Workflows

- **MUST** Identify both the Workflow and its trigger using the [source catalog](../../src/contexts/collaboration/domain/repository-actions-automations.service.ts). Internal completion receipts must not be used to determine cancellation, rerun, or redelivery of public Runs.

<a id="domain-activity-rules"></a>

## Check-in and checkout

- **MUST** Verify handling of checkout without a prior check-in.

## Text announcements

- **MUST** Verify the announcement source using the current Owner and generation. Only published versions that remain authorized may be displayed or passed to Notification to record read state.
- **MUST NOT** Substitute list discovery, read receipts, or prior management rights for the current source check.

## Group delivery eligibility

- **MUST** Recheck delivery eligibility when a binding becomes invalid.

## Discussions and answers

- **MUST** Select authorization under the [Discussion rules](../../src/contexts/collaboration/domain/repository-discussion.aggregate.ts) and verify the original intent. Recheck announcement maintenance eligibility, withdrawal, and comment validity even on replay.

## Traffic observations

- **MUST** Use only daily summaries for Community and check management eligibility separately for Traffic details. Verify counting semantics for the same time interval and for missing days.

### Contribution statistics

- **MUST** Recalculate contributions for the same period from source records.

### Activity statistics

- **MUST** Use the same authorized time window for participants, Issue counts, and details; verify events at the start, at the end, and outside the interval.

## Issue relationships

- **MUST** Check handling of cycles in parent-child or dependency relationships.
- **MUST** For dependency queries, first verify read access to both Repositories, then verify the source Repository of each endpoint Issue. Omit the edge when an endpoint is missing or misplaced; preserve unknown status when closure fields are missing.

## Issue lifecycle

- **MUST** Compare the states of Issues with the same number in two Repositories and confirm that closing an Issue affects only the target Issue.

## Labels

- **MUST** Check the identities of same-name labels across Repositories.

## Location positioning

- **MUST** Verify distance results when an address lacks coordinates.

## Milestones

- **MUST** Verify which Repository each Issue and milestone belongs to.

<a id="domain-repository-rules"></a>

## Repositories and ownership

- **MUST** Use the same Team assignment criteria in both management views. Reject cross-organization and stale assignments. Require the incarnation issued at creation and the link version issued at affiliation. Missing identity must never imply access.
- **MUST** Have the source use case verify Owner or Maintain eligibility. Use domain rules to decide authorization, transfer, and visibility changes, and recheck current eligibility and version at commit.
- **MUST** Compare Repository ID and direct assignments before and after transfer.
- **MUST** Let Repository determine the conditions under which history may be discarded and the retention checklist for deleting an empty Repository. Check every item in the same transaction; any retained fact prevents dereferencing and deletion.

## Pull changes

- **MUST** Compare differences between source and target revisions.

## Branches

- **MUST** Verify the commits referenced before and after moving a branch.

## Version commits

- **MUST** Check the relationship between a commit and its parent revisions.

## Resource forks

- **MUST** Verify the fork source and the new resource identity.

## Push changes

- **MUST** Check handling of a stale base revision.

## Version tags

- **MUST** Verify the revision referenced by a tag.

## Wiki revisions

- **MUST** Recheck the previous revision after updating a page.
