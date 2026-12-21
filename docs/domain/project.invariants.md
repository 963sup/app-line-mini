# 專案與收錄 · 不變量與驗收

驗收反例：目標儲存庫拒絕寫入時，草稿不得留下部分轉換。

[模組清冊](README.md) · [領域模型](project.model.md) · [不變量](project.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

<a id="rules"></a>

## 決策條件

### Boundary review

- **MUST** Identify the planning decision that changes and apply the [Project domain decisions](#domain-rules). Separate the proposed scope, priority, dates and required inputs from the source work and any actual resource commitment.
- **MUST NOT** Let a planning assignment create a membership, reserve capacity or authorize execution.
- **SHOULD** Change the plan while holding the source work constant, then change the source while holding the plan constant. Check what each viewer can still see.
- **MUST** Check planning transitions independently from Issue closure and personal Todo completion.

- **MUST** Own planning Items, drafts, fields, views and independent ProjectTask lists. Follow [GitHub Projects](https://docs.github.com/en/issues/planning-and-tracking-with-projects/learning-about-projects/about-projects) for Issue references and [draft conversion](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-items-in-your-project/converting-draft-issues-to-issues) for destination selection. Consume current IAM and Repository contracts. Inclusion never transfers Issue ownership or grants source access. [Charter](project.model.md#scope) · [Ports](#ports)
- **MUST** Resolve Project management and the current Owner version in Application. Verify the same version at commit. Keep lifecycle, draft, field and view replay decisions in Domain. Test stale writes and replay after source revocation.
- **MUST** Keep conversion coordination and viewer-specific Item projection in Application. Verify details and counts at both source read-eligibility levels, including revoked and archived items across pages. Preserve Item identity.
- **MUST** Keep Project inclusion independent of Repository navigation links per [Resource Relationship](../../src/contexts/domain-map.md#resource-relationship). Persist relationships using Item and source identities. For each item, verify source Issue detail and current target Repository read access. Resolve Issue titles, numbers and state only at read time under the viewer’s source eligibility.
- **MUST** Preserve independent User or Organization ownership of Projects. Distinguish same-number Issues from multiple Repositories by stable Issue ID; Project owns field definitions and Item owns values. For field or projection changes, verify multiple Repositories, cross-Owner access, source revocation, value isolation for the same Issue across Projects and source survival.
- **MUST** Route edits to referenced Issue facts through authorized Repository operations. Verify that changing planning fields alone, archiving or removing an Item leaves the Issue intact.
- **MUST NOT** Restrict Project containers by Repository ID or require navigation Links for inclusion.

- **MUST** Apply [task handover](#domain-planning-rules) and [draft promotion](#domain-planning-rules) constraints to their source operations and consumers across paths.

### L3 authority review

- **MUST** Apply [Collaboration](../../src/contexts/collaboration/AGENTS.md) alongside the current charter. Keep planning revision, task lifecycle and source reference distinct.
- **MUST NOT** Make a saved view authoritative for progress or source eligibility.
- **SHOULD** Recheck source visibility after transfer with unchanged project revision.

<a id="ports"></a>

## 契約與驗收

### 邊界決策與拒絕語意

| 操作語意 | 所需依據               | 成立結果           | 拒絕或重送                       |
| -------- | ---------------------- | ------------------ | -------------------------------- |
| 收錄工作 | 管理者、專案、來源識別 | 獨立 Item          | 無來源資格時拒絕                 |
| 轉正草稿 | 草稿、目的庫與意圖     | Issue 與引用同提交 | 相同意圖重送不重建，衝突不得覆寫 |
| 查詢視圖 | 讀者與篩選條件         | 授權後的頁面及統計 | 撤權後不得由計數洩露來源         |

表內為契約語意索引。下列具名操作保留發布識別、方向和相容格式。外部依賴由[章程](project.model.md#scope)指定來源。驗收以來源重讀、授權失效與重送後效果為準。

### 操作追溯與驗收

正式 HTTP 與 RPC 共用輸入輸出依操作清冊。 [編輯用例](../../src/contexts/collaboration/application/project-access.service.ts)核對主體及 IAM 名冊。[寫入端](../../src/contexts/collaboration/adapters/outbound/persistence/project/firestore/project-main.server.ts)在同一嘗試重驗 Owner 版本並套用領域決策。

[期限查詢](../../src/contexts/collaboration/application/project-read-project-date-deadline.query.ts)先讀同一批 Project、Item、Field，取得 IAM 資格和必要的 Repository Issue 讀權後才讀 Status。[待辦移交](../../src/contexts/collaboration/application/project-manage-project-task.command.ts)與來源收據共用同一次交易。重送時若草稿已轉正，須重驗 Issue 可見性。

[草稿轉正](../../src/contexts/collaboration/application/project-convert-draft-issue.command.ts)依[共同交易](../development/architecture.md#共同交易)重讀專案。領域判定轉正、拒絕或重送。Application 在同一嘗試內安排來源建立及繫結，重送先確認目的庫讀權和 Owner，再核對原 Issue 所屬庫。[Bootstrap](../../src/bootstrap/dependencies/project/firestore/project-main.server.ts) 將轉正與投影用例綁定至具名 Port。Adapter 固定文件鍵並執行條件寫入。

[項目查詢](../../src/contexts/collaboration/application/project-list-my-projects.query.ts)逐頁向 Repository 取得當前授權投影，保留 Item 身分與本專案欄位。關係圖只選取全頁合併後可讀且未封存的 Issue，超過來源上限則整體略過。Adapter 依同一快照分頁，不逐項查詢。

| 能力與用例     | 操作者、資源、授權及狀態效果                                                                                                                                 | 模型／用例、入口或 Port                                                                                                                                                                                                  | Adapter／組裝與驗收                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| 容器生命週期   | 可管理 Owner 的使用者依建立意圖取得專案；後續改名、關閉、重開、刪除作用於穩定 ID 及版本。                                                                    | [manage-project](../../src/contexts/collaboration/application/project-manage-project.command.ts) · [契約](../../src/contexts/collaboration/contracts/project-manage-project.contract.ts)                                 | [接線](../../src/bootstrap/dependencies/project/firestore/project-main.server.ts)                                           |
| 目錄與公開標題 | 以當前 Owner 與可見性查閱標題，撤回分享後相同 URL 停止揭露。                                                                                                 | [read-public-container](../../src/contexts/collaboration/application/project-read-public-container.query.ts) · [契約](../../src/contexts/collaboration/contracts/project-read-public-container.contract.ts)              | [接線](../../src/bootstrap/operations/project/project/project-read-public-container.server.ts)                              |
| 收錄與封存     | 有專案管理資格者收錄可讀來源或解除；項目封存保留來源，查詢與計數依兩端權限。                                                                                 | [manage-issue-items](../../src/contexts/collaboration/application/project-manage-issue-items.command.ts) · [契約](../../src/contexts/collaboration/contracts/project-item-manage-issue-items.contract.ts)                | [接線](../../src/bootstrap/dependencies/project/firestore/project-main.server.ts)                                           |
| 草稿與轉正     | 操作者具 Project 管理資格與目的 Repository 的 Issue 建立資格。轉正時同筆建立 Issue 並繫結原 Item；並行與解除後重送不能再建 Issue，來源撤權後不能使用原結果。 | [convert-draft-issue](../../src/contexts/collaboration/application/project-convert-draft-issue.command.ts) · [契約](../../src/contexts/collaboration/ports/outbound/project-convert-draft-issue.out-port.ts)             | [接線](../../src/bootstrap/operations/project/project-item/project-convert-draft-issue.server.ts)                           |
| 視圖設定       | 管理者為專案建立或異動已儲存視圖，編輯、刪除須比對版本，只影響專案呈現。                                                                                     | [manage-views](../../src/contexts/collaboration/application/project-access.service.ts) · [契約](../../src/contexts/collaboration/contracts/project-view-manage-views.contract.ts)                                        | [接線](../../src/bootstrap/dependencies/project/firestore/project-main.server.ts)                                           |
| 同 Owner 導覽  | 管理者在同 Owner 的專案與庫間新增或移除 Link；重讀後確認關係，來源 Issue 仍獨立。                                                                            | [manage-repository-links](../../src/contexts/collaboration/application/project-manage-repository-links.command.ts) · [契約](../../src/contexts/collaboration/ports/outbound/project-manage-repository-links.out-port.ts) | [接線](../../src/contexts/collaboration/adapters/outbound/persistence/project/firestore/project-repository-links.server.ts) |

**分工驗收。** 同一草稿並行轉正後以原 Item 身分重讀，只能對應一個來源 Issue；解除收錄後重播原轉換不能重建 Item。讀者失去來源讀權時，以儲存 View 和一般清單分別重查項目與數量。

**模組接線。** [專案清單 Port](../../src/contexts/collaboration/ports/outbound/project-list-my-projects.out-port.ts)定義「已解析項目」，經既有 client 與 persistence 契約提供。轉正命令使用 Item 身分、來源命令及版本化交易，與清單投影的欄位獨立。

草稿轉正透過 [Repository 來源建立契約](../../src/bootstrap/operations/repository/repository-collaboration.server.ts)提交目的 Issue，Project 在同一交易維護原 Item 的穩定身分。目的庫的 Issue 建立資格維持來源政策。

群組設定的來源查詢在呼叫者交易中讀取專案 Owner 與建立世代。 [群組綁定設計](../design/line/SPEC.md)

**欄位與欄位值。** [manage-fields](../../src/contexts/collaboration/application/project-access.service.ts) · [契約](../../src/contexts/collaboration/contracts/project-field-manage-fields.contract.ts) · [Port](../../src/contexts/collaboration/application/project-access.service.ts)。欄位建立、取值、更新及退役已有隔離 Emulator 與瀏覽器驗收案例。

欄位更新／刪除以 Project 管理資格與定義版本提交，保持 Option ID，拒絕跨 Project、退役寫入、過期版本或選項引用失效。欄位退役後重讀 active／archived Item 不披露該值，舊建立請求不能復活欄位。驗收案例見同一欄位 Emulator 測試及 。

單選預設值與明示移除選項／週期沿用 project.field.create、project.field.update，驗收新項目套用、既有項目不回填、退役引用清空、同意圖重送及 ID 禁止重用。

[個人待辦移交](../../src/contexts/collaboration/contracts/project-task-task.contract.ts) 以既有 Task RPC 操作、同一 UnitOfWork 及兩端目前事實提交。

`matrix` 沿用視圖建立、更新、刪除及讀取操作。來源投影可含 `workPosition`，只供讀取。未對齊項目保留 Item 編號和欄位。參見[矩陣契約](project.model.md#scope-10)。

### 追查 Issue 關係

[單一專案詳細查詢](../../src/contexts/collaboration/contracts/project-list-my-projects.contract.ts)可明選 `graph: true`，必須指定 `projectNumber`，與摘要互斥。Issue 欄位沿用 [Repository 公開讀取契約](../../src/contexts/collaboration/contracts/repository-public.api.ts)。

- 同次授權讀取的未封存議題 → 超過任一來源上限？；超過任一來源上限？ （是）→ 省略全圖，消費端提示超限；超過任一來源上限？ （否）→ 僅在當前視圖的已授權圖內探索。
- 僅在當前視圖的已授權圖內探索 （上游或下游）→ 兩端都明確開啟且無結案原因？；兩端都明確開啟且無結案原因？ （否）→ 略過這條阻擋關係；兩端都明確開啟且無結案原因？ （是）→ 沿阻擋關係追查。
- 僅在當前視圖的已授權圖內探索 （父項或子項）→ 沿父子關係導覽，結案後仍可追查。

| 範圍                                                                                                                       | 上限與結果                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [來源投影](../../src/contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-issue.server.ts) | 600 個節點、1,200 筆來源關係、120 筆證據。                                                  |
| [路徑查詢](../../src/interfaces/app/features/project/views/project-trace-work.model.ts)                                    | 每個起點對各終點保留一條最短路徑，最多四層、總共 128 條。只有漏掉尚未到達的終點才標記截斷。 |
| [畫面分頁](../../src/interfaces/app/features/project/views/project-work-explorer.view.tsx)                                 | 每頁八條。                                                                                  |

<a id="domain-rules"></a>

## Project · Planning and tracking

### Objectives and scope

- **MUST** Define the planning objective, scope, inclusion criteria and effect of regrouping, removal and closure. Separate planning authority from execution. Project closure cannot terminate source work.
- **MUST** Distinguish inclusion, priority, ordering, grouping, assignment and dependencies. Specify which values vary by Project and which facts follow the referenced work.
- **MUST NOT** Create multiple work facts for different views or interpret a filter as a lifecycle transition.

### Plans and dependencies

- **MUST** Separate baseline, revised plan, forecast, commitment and actual dates. Distinguish planned effort, confirmed capacity and recorded time. Define dependency direction, type, scope, conflict handling and invalidation. Reject cycles where acyclicity is required.
- **MUST NOT** Rewrite execution history when replanning, infer a resource commitment from a schedule or duplicate source dependency authority.
- **SHOULD** Retain the rationale for significant changes to scope, dependencies or dates.

### Planning values and resource demand

- **MUST** Locate a planning value by Project, Item and field definition. Distinguish field configuration, an Item's value and the view that selects it. Represent a resource request by its required input, unit and period where relevant. Leave confirmation of availability and use to Resource.
- **MUST NOT** Introduce a separate lifecycle for a date, objective or progress label solely because a view displays it. Require an independent planning decision before promoting a field to a model.
- **SHOULD** Exercise two Projects with different dates or priorities for the same Issue. Change one field and remove a view. Verify the other Project's values, the source Issue and confirmed allocations remain unchanged.

### Progress, delivery and views

- **MUST** Define denominators, weights, completion criteria and the treatment of added, removed, cancelled and reopened work. Distinguish work completion, milestone attainment, delivery and acceptance.
- **MUST** Distinguish unknown, unavailable and inaccessible sources internally without disclosing protected facts. Specify how transfers or access loss affect projections, fields and counts.
- **MUST NOT** Count missing evidence as completion, write progress back as source state or infer source access from view access.
- **SHOULD** Rebuild projections from eligible facts and compare results after reordering, retries and source changes. Verify schedule conflicts and dependencies independently of progress.

### Todos, drafts, and inclusion

- **MUST** Use the [model](project.model.md#model) to distinguish personal Todos, drafts within a Project, and Items referencing an Issue. Accept Todo handoffs only when the Todo is incomplete, unassigned, undeleted, and consistent with the original intent. Preserve explicit date fields and the Todo; verify that the original Todo cannot be reopened after handoff.
- **MUST** Preserve Item identity, the archived flag, and Project field values when converting a draft; replace only the draft contents with the stable Issue ID. Verify redelivery of the same intent, conflicts with a different Issue, and rejection of deleted drafts.
- **MUST** Verify Todo completion, planning status Done, and Issue closure separately. None of these states may independently determine either of the other two.

### L4 and L5 acceptance

- **MUST** Name the model that rejects an invalid transition and the facts that must share its commit. Keep planning revision, task lifecycle and source reference distinct.
- **MUST NOT** Introduce a second decision in a mapper or read model.

<a id="domain-planning-rules"></a>

## Project containers

- **MUST** Check Owner scope for Projects with the same name.

### Standalone task lists

- **MUST** Distinguish list completion from closure of the source Issue.

- **MUST** Accept personal task handover only from its actor into an open same-Owner Project. Commit the terminal receipt with the draft. Verify concurrent handover, stale intent and replay against the original Item.

### Work inclusion and drafts

- **MUST** Verify Item identity and the source reference after converting a draft into an Issue.

- **MUST** Cover concurrent success and replay after removal when promoting drafts. Check Project management and destination Repository Issue creation eligibility; compare eligible non-destination-Owner collaborators with summary-only readers.

<a id="domain-repository-link-rules"></a>

## Repository links

- **MUST** Recheck the same-Owner requirement after transfer.

## Project fields

- **MUST** Verify the Project scope and identity of field values and field definitions. Verify that same-version data with a different key cannot be replayed, written, or disclosed.

### Saved views

- **MUST** Compare the original set of included Items after filtering.
