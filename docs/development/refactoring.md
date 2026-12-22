<a id="四個-context-與通道重構計畫"></a>

# Refactoring plan for current Contexts and channels

Use the [Domain Map](../../src/contexts/domain-map.md) to determine ownership, the [architecture matrix](architecture.md) to restrict imports, and the [operation inventory](operations.md) to verify public entry points. This plan defines delivery order. It grants no permission to deploy, rewrite production data, or enable new channels.

<a id="基準與範圍"></a>

## Baseline and scope

Use [the current strategy](../../src/contexts/strategy.json) for ownership. [ADR-0001](../architecture/adr/0001-context-boundaries.md) describes the historical four-Context split. Since the handover at `f302ca6`, the existing HTTP and RPC interfaces, Query Keys, Operation IDs, and data keys have remained in place. Use the relevant pre-change diff to restore LINE wiring. Maintain [channel implementations](../../src/contexts/communication/README.md#adapter-entry-points) and platform SDKs according to their respective technical responsibilities.

Using `f4843ad` as the baseline before transaction refactoring, commit `0bc9954` removed 47 instances of native transaction unwrapping and four implicit callback parameters from Bootstrap. Continue verifying the entire directory. The batches below form a regression checklist. Some work is already complete.

<a id="組裝與來源移交"></a>

## Composition and handover to source Contexts

Compared with `fcaec63`, the owning sources now handle the 11 calls that Bootstrap previously made directly to Domain. Use [type checks](verification/ast.md) to prevent the composition root and protocol Adapters from executing domain functions directly. This count excludes handwritten policies and decisions the persistence layer makes under source contracts.

| Entry point and original risk                                           | Current responsibilities                                                                                                                                                                                             | Regression evidence                                                                                       |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Repository’s `changeResource` mixed Owner and field permissions         | The [management use case](../../src/contexts/collaboration/application/repository-manage-repository.command.ts) resolves the actual Owner and operation. The persistence layer commits against the original version. | Loss of prior authorization after transfer, archiving behavior, and rereads after conflicts               |
| Retries for Issues, Discussions, Wiki, notifications, and subscriptions | [Repository](../domain/repository.invariants.md#ports) determines events, revisions, recipients, and terminal states. The Adapter applies only the source plan.                                                      | Reassignment, revocation, different intents under the same key, partial failure, and transaction rollback |
| Login, rosters, invitations, and groups                                 | IAM verifies identities. Organization owns rosters. Channel verifies group bindings. The inbound adapter parses the protocol.                                                                                        | Rebinding, revocation, retries after commit, and consent versions                                         |
| Inclusion, draft conversion, handover, and deadlines                    | [Project](../domain/project.invariants.md#ports) coordinates versions, references, and valid transitions.                                                                                                            | Concurrent attempts and retries within the same Scope produce a single source fact.                       |
| Human, Financial and Information                                        | Workforce revalidates participation. Resource verifies financial approvals and pinned revisions.                                                                                                                     | Role changes, incorrect generations, points reversal keys, and retrieval failures                         |
| Physical inventory                                                      | [Physical](../domain/resource.model.md#domain-physical-model) separates custody changes from ownership.                                                                                                              | Reject insufficient quantities without a partial transfer.                                                |
| Group interactions and evidence                                         | Workforce and Channel distinguish command receipts from message evidence and confirmed dates.                                                                                                                        | Replay a handoff without creating attendance. Revoke evidence before adoption and verify refusal.         |
| Digests, scheduling, and Workers                                        | [Source and channel wiring](../../src/bootstrap/README.md) injects named jobs. The executor handles shutdown and retries.                                                                                            | Recipient changes, fault isolation, and bounded retries                                                   |

<a id="領域模型與寫入權威"></a>

## Domain models and write authority

Use `daa5fd7` only for historical comparison. Resolve current module boundaries through the [Domain Map](../../src/contexts/domain-map.md). Compare named decisions and registered data keys instead of relying on historical totals. Follow the [architecture diagrams](architecture.md) for static imports and [source relationships](../../src/contexts/domain-map.md) for runtime authorization and commits.

| Scope and previously scattered logic                                      | Consolidated decisions and external responsibilities                                                                                                                                                                                                                                   | Counterexamples or readback                                                                                                |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| IAM roster operations and Owner filtering                                 | [Team](../../src/contexts/governance/domain/organization-account-team.aggregate.ts) decides five structural transitions. The use case checks account identity, current roster, and version before requesting a conditional commit.                                                     | Same version with a different account, parent cycles, stale Team generation                                                |
| Repository two team lists and repository deletion queries                 | [Governance](../domain/repository.model.md#model) consolidates Grant eligibility, transfers, and history retention rules that block deletion. The Adapter runs bounded queries one at a time and stops at the first match.                                                             | Cross-organization access, recreated teams, deletion denied if any retained fact exists                                    |
| Repository Pulse and Traffic composition                                  | Keep time windows and metrics as pure policies. Application composes [statistics](../../src/contexts/collaboration/application/repository-read-insights.query.ts) and [activity digests](../../src/contexts/collaboration/application/repository-read-pulse.query.ts) for each viewer. | Exclude participants outside the window. Skip detail processing for viewers with insufficient permissions.                 |
| Workforce participation and Activity wiring                               | [Workforce](../domain/workforce.invariants.md) checks the expected actor, authorization, pairing, and interval. Retain the Repository observation, event, and pending delivery contracts.                                                                                              | Identity mismatch prevents a transaction from starting. An invalid start precludes completion. Rollback leaves no receipt. |
| Six Financial budget operations and Points criteria                       | [Budget](../../src/contexts/operations/domain/resource-financial-budget.aggregate.ts) determines capacity and version transitions. Retain the single points ledger, initial account values, and authorization criteria.                                                                | Over-allocation, revocation, repeated reversal of the original transaction, and atomic approval and deduction              |
| Scattered Information disclosure decisions                                | [Knowledge entry](../../src/contexts/operations/domain/resource-information-knowledge-entry.aggregate.ts) consolidates state-based eligibility. Use cases still verify each pinned version and source permission.                                                                      | Withdrawn or unknown states, a revision that still exists after source access was revoked                                  |
| Dormant Physical inventory                                                | Unconnected write chain retired; retain [reservation candidate](../domain/resource.model.md#domain-physical-model) and historical collection.                                                                                                                                          | No active callers; reservation tests retained.                                                                             |
| Project persistence mixed draft conversion, pagination, and field updates | [Use cases and contracts](../domain/project.invariants.md#ports) coordinate the destination Issue within the transaction. The Item retains its identity and fields. Application revalidates the source and composes projections.                                                       | Different keys at the same version, retries, revocation, and cross-project isolation                                       |

Project fields, drafts, and visibility, Repository visibility, Notification digest subscriptions, and Financial decisions and reversals share a [safe adjacent-version comparison](../../src/core/resource/resource-version.core.ts). Version zero rejects retries with negative versions. Each Context also checks the original intent, result, and authorization.

Following [ADR-0004](../architecture/adr/0004-governance-collaboration.md), retain existing Issues, and independent ProjectTask. Relocate queries and draft conversion coordination, consolidate eligibility criteria, extract transitions from existing models, and remove redundant forwarding and obsolete persistence exports. This work introduced no standalone models, historical copies, or shared resource state machines. Before adding a model, document the official product, REST, and GraphQL semantics and how the local domain differs. Obtain a decision first if no equivalent exists or policy remains unsettled.

<a id="project-的-github-語意對照"></a>

### Mapping Project to GitHub semantics

[Projects](https://docs.github.com/en/issues/planning-and-tracking-with-projects/learning-about-projects/about-projects) use fields, iterations, and views to plan work. [Repository links](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/adding-your-project-to-a-repository) provide navigation. [REST Items](https://docs.github.com/en/rest/projects/items) distinguish inclusion from source content. [GraphQL Projects](https://docs.github.com/en/graphql/reference/projects) distinguish ProjectV2Item, DraftIssue, and conversion operations. Reuse the existing Item, fields, and drafts accordingly. The destination Repository retains Issue write authority. Explicit handover of personal Tasks, a shared transaction, and receipts are local project contracts. GitHub’s public API does not establish how its internal transactions work.

<a id="phase-25"></a>

## Phase 2.5 · Decision and dependency audit

The question for each flow is who may still refuse after the previous actor said yes. [ADR-0011](../architecture/adr/0011-resource-boundaries.md) remains a proposal. No Context receives a new collection, deployment or write authority here.

### As-Is before the changes

Arrows show decisions taken while serving requests. The group form and the server both encoded the same transitions. The conversation composition callback could be omitted by an Application caller. The workforce composition root decided whether to fetch a calendar.

<a id="diagram-phase-25-before"></a>

```mermaid
flowchart TD
  Form["Group form"] --> Preview["Local stage rules"]
  Form --> Route["Group HTTP"]
  Route --> Wiring["LINE Bootstrap"]
  Wiring --> Access["Repository step eligibility"]
  Wiring --> Charge["Question authorization and counter"]
  Access --> Command["Group command"]
  Command --> Policy["Server stage rules"]
  Time["Time RPC"] --> Root["Workforce Bootstrap"]
  Root --> Attempt["Organization transaction"]
  Root --> Edition["Fallback calendar"]
```

### To-Be applied to the selected flows

Bootstrap injects scoped capabilities. HTTP and RPC still parse their original contracts. Arrows below show calls and observations, including an external read that must follow a successful transaction.

<a id="diagram-phase-25-after"></a>

```mermaid
flowchart TD
  UI["Interaction feature"] -->|preview| Stage["Channel stage policy"]
  UI -->|request| HTTP["Group HTTP"]
  HTTP --> Work["Channel group use case"]
  Work -->|current rights| Access["Repository facts"]
  Work --> Stage
  Work -->|one attempt| Save["Work and audit"]
  HTTP --> Ask["Conversation use case"]
  Ask --> Charge["Authorize and debit attempt"]
  Charge -->|after commit| Model["Paid provider"]
  RPC["Time RPC"] --> Time["Workforce use case"]
  Time --> Tx["Roster and work period"]
  Tx -->|committed unplanned read| Edition["Calendar source"]
```

### Port, adapter and application inventory

Snapshot counts are source files in the dependency graph, excluding generated internationalization. A function signature can be an inbound port. A capability can be inline or a domain repository. Counts exclude these implicit ports. Use [the operation index](operations.md), [source registry](../../src/contexts/strategy.json), [owners](architecture.md#權責與驗收) and [per-file import checks](architecture.md#變更與驗收) for individual identities.

| Subdomain     | Explicit ports in / out | Adapters in / out | Application before → after | Boundary test                                                             |
| ------------- | ----------------------- | ----------------- | -------------------------- | ------------------------------------------------------------------------- |
| Governance    | 5 / 10                  | 27 / 12           | 29 → 30                    | A team alias survives in history but no longer identifies the active team |
| Collaboration | 3 / 37                  | 71 / 35           | 68 → 70                    | A retained review loses head visibility                                   |
| Operations    | 1 / 14                  | 14 / 20           | 38 → 38                    | A checkout survives refusal of the financial proposal                     |
| Communication | 2 / 18                  | 17 / 23           | 33 → 33                    | A visible report still requires write permission to deliver               |
| Engagement    | 1 / 3                   | 2 / 8             | 5 → 5                      | Completion redelivery must not award twice                                |
| Platform      | 0 / 0                   | 1 / 0             | 1 → 1                      | A mismatched subject cannot write a locale through the injected writer    |

The 177 Application files include 90 commands, 70 queries, 11 services and 6 handlers. Inbound adapters include 90 server functions, 29 HTTP, 11 LINE and 2 Telegram files. Outbound adapters include 78 persistence, 8 messaging, 8 integration and 4 recognition files. Bootstrap has 158 operation files, 27 dependency files, one events file and one public entry. Interfaces has 483 app files, 69 primitives, 50 routes and 4 webhooks. These are locations, not proof of actual authority.

For each of the 363 registered intents, take the decoded transport links in the operation index. Traverse resolved imports excluding type-only edges from each entry. The first entry for 362 intents reaches Bootstrap, Application, Domain and Persistence independently. The remaining PNG renderer reaches composition only. This scan includes barrels and cannot establish execution order, mandatory writes or event delivery. Compare [direct Context imports](architecture.md#context-內部構件與跨域協作) with the registered contracts. Before and after, 44 consumer files connect 17 Context pairs. Only the router and its generated route tree have circular file edges. The existing type-only return edge is retained for checkout compatibility.

### Decisions, transaction participants and read models

| Consumer → entry                                    | Decision, outbound requirement and commit                                                                                                                                                                                                                                                                      | Projection, risk and regression                                                                                                                                                                                                                                |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LINE work link → group HTTP → Channel               | [List and work eligibility](../../src/contexts/communication/application/channel-resolve-line-resource.query.ts) share live reads. GroupListing exposes only group candidates and presence. The command verifies binding generation, revision and stage, then stages the work and the change record together.  | [Stage preview](../oracles/channel/group-work.md) shares one policy. The client cannot grant access. [Source tests](../../tests/properties/properties-line-work.test.ts) cover revoked access, stale generation, absence, stale version and successful writes. |
| Group question → conversation use case              | [Question accounting](../../src/contexts/communication/application/channel-question-budget.command.ts) commits the counter before the provider. The original policy, actor, revision and permission must still match. Resource separately reserves daily spend.                                                | [Accounting histories](../../tests/properties/properties-conversation-accounting.test.ts) separate paid attempts from characters and ensure rejection before provider calls. A missing answer does not refund an attempt.                                      |
| Organization time RPC → Workforce                   | [Time use case](../../src/contexts/operations/application/workforce-organization-time.command.ts) obtains roster and scoped period store per attempt. The current edition is a post-commit read for authorized days without a plan. Bootstrap provides the clock and timeout.                                  | [Retry tests](../../tests/properties/properties-workforce-time.test.ts) cover stale policy data, changed membership and calendar failure. A planned day keeps its edition.                                                                                     |
| Issue mention → Organization → Repository           | [Team candidate query](../../src/contexts/governance/application/organization-team-mentions.query.ts) joins current organization and enterprise links to canonical names and generations in the supplied scope. Repository retains final account and read checks. UsernameReader excludes receipts and writes. | [Team cases](../../tests/properties/properties-team-governance.test.ts) cover rename, stale incarnation, nested membership, self and unlink. Candidates are never grants.                                                                                      |
| Version query, insights and merge → Repository      | [Pull access](../../src/contexts/collaboration/application/repository-pull-access.service.ts) reads grants and version state. Only the command needs mutation capability. The traffic write requests observe alone.                                                                                            | [Pull cases](../../tests/properties/properties-repository-pull-access.test.ts) distinguish author and reviewer revocation from an old receipt.                                                                                                                 |
| Feed and read receipt → Repository and Notification | [Announcement source](../../src/contexts/collaboration/application/repository-announcement-source.service.ts) binds live owner and generation. Read ports cannot save the publication. Notification checks the displayed version in the same receipt attempt.                                                  | [Announcement cases](../../tests/properties/properties-announcement-source.test.ts) cover withdrawal, transfer, duplicate candidates and version conflict.                                                                                                     |
| Attendance → committed event → Resource             | Preserve the [delivery handler](../../src/contexts/operations/application/resource-receive-checkout.handler.ts) and original atomic budget, disbursement and points posting. Neither registration nor a suggestion constitutes approval.                                                                       | [Settlement tests](../../tests/e2e/e2e-financial-settlement.spec.ts) cover concurrent grant, compensation and rollback. No Finance or Payroll writer.                                                                                                          |

### UI and cache ownership

| Scope                         | Retained responsibility                                                                                                            | Failure and invalidation                                                                                                                                                                                                |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pages, routes, webhooks       | Route, lazy feature selection, protocol forwarding                                                                                 | No stage matrix or direct group form in the home page                                                                                                                                                                   |
| Group feature                 | Viewer + group + action lists, viewer + group + resource details, viewer + resource settings. Resolve selection from current rows. | Binding changes refresh all three. Work changes refresh the detail. Abort old reads, drop disabled results on revocation and never resume writes on reconnect.                                                          |
| Workforce                     | Activity keys use viewer, owner, repository and filters. The organization time query identifies the member separately.             | Reread both families for the original viewer and organization on settlement, including unknown results. [Cache cases](../../tests/properties/properties-query-boundary.test.ts) protect other actors and organizations. |
| Financial                     | Keep refresh fan-out in the feature. Only approve, grant and reverse can trigger a posting refresh.                                | Explicit retry retains original variables. [Lost response](../../tests/e2e/e2e-finance-replay.spec.ts) checks the effect. Cache success cannot create a receipt.                                                        |
| Other features and dashboards | Keep input drafts, localization, sorting, display projections and navigation at the edge.                                          | Authorize every read against current source facts. Review query keys and cancellation alongside account switching before changing shared defaults.                                                                      |

### Remaining work and recovery

The static scan does not establish every callback or tenant switch. Review personal session and webhook wiring, the mixed read/change slug store, and source checks in file publication before narrowing them. Preserve the original policy if a proposed consolidation changes the refusal or the atomic participants. Keep inventory and custody with Resource. A reservation policy alone is insufficient evidence for a deployed writer.

Rollback each vertical slice together with its bindings and consumers using the pre-change diff. Preserve unrelated work and do not roll back receipts or committed records. Stop a cutover if access, replay, scoped reads, transaction outcomes or contract comparison diverge.

<a id="phase-3-information"></a>

## Phase 3 · Information

[ADR-0011](../architecture/adr/0011-resource-boundaries.md) identified a gap between a named file operation and evidence of its decisions. [Context Map](../../src/contexts/domain-map.md) records the collaboration. The static import graph remains separate. Registration in an operation family such as Content grants no authority to publish, disclose or delete.

<a id="diagram-information-boundaries"></a>

```mermaid
flowchart TD
  R["Repository 歸屬與權限"] -->|來源資格| F["Resource.Information 檔案與版次"]
  R -->|管理與讀權| K["Information 知識條目"]
  F -->|固定證據| K
  F -->|驗證原版| I["Repository Issue 引用"]
  F -->|核對憑證| E["Resource.Financial 申報"]
  C["Channel 對話來源"] -->|重驗後封存附件| F
  C -->|確認採納| A["Repository.Content 公告"]
  R -->|發布資格| A
  A -->|可見公告| N["Notification 個人已讀"]
```

### Decisions and counterexamples

| Before                                                                                                                                                                                             | Authority and change                                                                                                                                                                                                                                                                                                                                                                 | Verification boundary                                                                                                                                                               |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A request key covered all files for one actor in one Repository. A lookup filtered by file hid another file's existing receipt. A second create of the revision document could fail after staging. | [File](../../src/contexts/operations/domain/resource-information-file.aggregate.ts) compares the revision target. [Firestore](../../src/contexts/operations/adapters/outbound/persistence/resource/firestore/resource-files.server.ts) retrieves the key within the authorized repository before checking the current head. A version of zero cannot produce a second first edition. | RES-REV-01 compares exact, conflicting and archived receipts. The [emulator](../../tests/e2e/e2e-information.spec.ts) checks the losing writer and actual object names.             |
| Optional results from LINE made the Repository publication path appear to need a second fallback for a missing result.                                                                             | [Publication](../../src/contexts/operations/application/resource-write-file.command.ts) preserves the commit callback's result type. The Repository writer already translates absence to conflict. A revoked Channel attachment may still return no result.                                                                                                                          | RES-PUB-01 observes commit and cleanup order. [Generated histories](../../tests/properties/properties-file-publication.test.ts) include an unknown result before and after commit.  |
| An Issue graph checked the file on its own. A historical link to file B with a revision of A also exposed A in list and detail reads.                                                              | The Repository read port now requires both identifiers. [Composition](../../src/bootstrap/dependencies/repository/firestore/repository-issue.server.ts) binds the same pinned reader used for download. The query skips invalid relationships without changing them.                                                                                                                 | RES-REF-01 covers the current source and work reference. The emulator separately checks both HTTP projections against a mismatched historical row.                                  |
| A failed refresh retained payloads, an upload could run under a later session and success-only refresh missed lost acknowledgements.                                                               | [File queries](../../src/interfaces/app/features/resource/file/resource-file-operations.model.ts) use the existing viewer and repository prefix, file or list discriminator and the active Repository generation scope where available. The form submits its expected subject.                                                                                                       | [Cache tests](../../tests/properties/properties-file-query.test.ts) check denial, scope change and settlement. The picker withholds revisions when the selected summary disappears. |
| Knowledge, confirmed conversation evidence and announcements shared vocabulary.                                                                                                                    | Keep their existing distinct owners. Reuse the entry policy, transactional dependencies and contract projection. Confirmed group rules do not pass through the knowledge publication lifecycle.                                                                                                                                                                                      | RES-KNOW-01 and [Channel cases](../../tests/properties/properties-attachment-confirmation.test.ts) cover withdrawal, lost evidence, confirmation, revoked access and replay.        |

### Runtime paths and effects

| Caller and inbound adapter                                            | Use case, port and composition                                                                                                                                                                                     | Commit, projection and client effect                                                                                                                                                                                                                                                                     |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Files route, file form, TanStack write-file function                  | writeFileForActor checks the trusted subject. publishRepositoryFile obtains source access and calls publishFileRevision. WriteFile binds a single scoped writer.                                                   | Stage immutable bytes first. Recheck owner, version when supplied, generation and write role in the transaction. Create the revision and set the head together. Refresh the original subject and repository family on settlement, including conflict and unknown result. No offline or automatic replay. |
| Files and evidence picker, read-files RPC, authenticated GET download | readFiles receives ReadFiles.list or history. resolveStoredFile calls storedFile with the actor and both identifiers in one read snapshot. downloadRevision reads only that object's path.                         | RES-READ-01 distinguishes authorized empty inventory, missing history and provider failure. History keeps legacy inline content. Download exposes name and bytes. Reads emit no event.                                                                                                                   |
| File extraction, extract-work-items RPC                               | extractWorkItemsForActor supplies extractionWriter and the existing Storage and recognition adapters. RES-EXT-01 checks distinct pinned pairs, preflight, active generation and final permission.                  | The provider can already have processed input before a late denial. Suppress partial results. Only explicit document save enters Repository version control.                                                                                                                                             |
| Issue evidence RPC, issue list, detail and graph                      | manageIssueEvidence uses the Repository writer and the same contentFileRevisionExists source as Financial and Knowledge, each in its own authorized transaction. Neither requires a synthetic WorkReference.       | Repository owns issueEvidence. A revision does not edit an Issue, expense or disbursement. Their original source operations control refresh and settlement.                                                                                                                                              |
| POST /api/knowledge/entries                                           | contractJsonEndpoint and withPrincipal call performKnowledgeEntry. operateKnowledgeEntry calls decideKnowledge, the scoped Repository reader, KnowledgeEntryStore and evidenceExists.                              | Read the current generation and pinned proof before releasing the record. Write only an accepted change to knowledgeEntries. No dedicated Knowledge UI, cache, notification or secondary publisher was found.                                                                                            |
| LINE webhook and attachment archive                                   | archiveConversationAttachment checks the live collected message before download and publication. archiveLineAttachment binds the original destination, group, policy and message identity to the same file writer. | Reauthorize inside the destination transaction. A lost source or changed target leaves no revision. No second storage writer or inferred publication event.                                                                                                                                              |
| Repository announcement view and inbox HTTP                           | performAnnouncement binds operateAnnouncement, current repository facts and AnnouncementStore. Channel confirmation binds manageRestrictedAnnouncement to the conversation transaction.                            | Native posts use contentAnnouncements. Refresh the subject's list and inbox. Restricted adoptions keep their separate identity. Notification rechecks current visibility before recording personal read state.                                                                                           |
| Discussion announcement view and server function                      | manageDiscussions binds the Repository discussion writer. Opening, revision and withdrawal follow Discussion policy.                                                                                               | Opening commits the discussion and number with discussion.created for collaboration consumers. Revision and withdrawal refresh detail and list without manufacturing a file or knowledge event.                                                                                                          |

### Recovery boundary

The transition below describes the [file rules](../domain/resource.invariants.md#ports-8). Only a positive acknowledgement can distinguish a new commit from a replay. The server cannot establish a permanent orphan from a missing response.

<a id="diagram-information-recovery"></a>

```mermaid
flowchart TD
  A["Authorize source"] -->|eligible| S["Stage fresh object"]
  S -->|acknowledged| T["Recheck scope and receipt"]
  T -->|new and current| C["Commit head and revision"]
  T -->|replay| P{"Same object path?"}
  T -->|known refusal| D["Discard this attempt only"]
  P -->|different| D
  P -->|same| K["Keep referenced bytes"]
  C -->|acknowledged| K
  C -->|unknown| U["Retain and requery"]
  T -->|unknown| U
  D -->|cleanup failed| U
```

On regression, isolate the affected operation, retain all source receipts and bytes, and restore the previous bindings and clients together from the scoped diff. Keep mismatched links hidden. Do not replay a mutation with a fresh identifier to investigate an uncertain outcome. Durable reconciliation requires an explicit retention policy, a source of in-flight attempts and proof that a path is unreferenced.

**Next execution request**

> 功能凍結下，依 ADR-0011 進行 Phase 4 蒸餾。推論預留與原日結算歸 Channel；未核定的逾時或補扣政策維持原行為。保留現行資料與契約，驗證 Oracle、Property、Integration 及 E2E。

**Phase 4 acceptance — 2026-12-21, b033ac3 baseline.** The [boundary decision](../architecture/adr/0011-resource-boundaries.md#phase-4--功能凍結與裁決修正) retires the inactive inventory write chain, transfers inference capacity to Channel and Notification persistence to its owner, and consolidates overlapping source decisions and UI composition without new product capabilities.

- Product LOC 113172 → 112362; maintained code 145858 → 145103; files 2467 → 2449; registered modules 49 → 48; direct import consumers 44 → 43. All 363 Operations, 352 contracts, 94 collection names and 103 laws retained; owner of lineConversationSpend changed without changing its key.
- Baseline and final Oracle: 74 files, 4914 cases, 4815 killed, zero gaps/unowned/nondeterministic, unchanged floors; file inventory 40/40 and Knowledge 106/106, inference 13/13. Properties 44 files/262 cases, E2E 29/29 (Emulator), native Typecheck, lint, Oracle lint, dependency/domain/strategy/contracts/docs, architecture docs 11/11 and production build passed.
- Evidence in .data/phase4-20261221 (metrics, before/after graph/strategy/semantic records, review ledger, paths, hashes, reports and logs). Source snapshot exactly matched the checked worktree. No commit, push, deployment or data migration.
- Remaining work is evidence-led, not a new feature phase: registry still records 271 pending obligations and 238 unresolved traces; finite Oracle models, actual provider/concurrent inference outcomes and direct comment mutation coverage remain limitations. Do not mistake a green existing suite for exhaustive domain correctness.

<a id="phase-5"></a>

## Phase 5 · Interfaces, Contexts and Core

Baseline `ce9f77e`; feature freeze, no new writer or public operation. The existing [dependency graph](architecture.md#整體依賴圖) and [Domain Map](../../src/contexts/domain-map.md) remain authoritative. File placement is not proof of decision ownership.

| Before                                                                                  | After and reason                                                                                                                                                                                                                                                                | Retained boundary / regression                                                                                                                               |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Core decided name reservation, redirects and Repository coordinates                     | Organization [owns naming](../domain/organization.model.md#公開名稱與轉址規格); Repository [owns site coordinates](../../src/contexts/collaboration/domain/repository-location.vo.ts). Consume their public contracts, not another mutable domain model.                        | Keep the same names, reserved keys, validation, historical bindings, coordinate predicate and transaction; naming properties and team emulator.              |
| Repository hosted inbox query and assignment effect                                     | Notification [reads its inbox](../../src/contexts/communication/application/notification-read-inbox.query.ts) and [applies assignment](../../src/contexts/communication/application/notification-receive-issue-assignment.handler.ts).                                          | Repository retains source permission and committed assignment; Notification owns personal effect. Same Ports, receipt and transaction; repository/inbox E2E. |
| Conversation duplicated schema and inbound payload; Issue View duplicated UI union      | Infer the validated [conversation input](../../src/contexts/communication/contracts/channel-conversation-input.schema.ts) and expose the [Issue View vocabulary](../../src/contexts/collaboration/domain/repository-issue-select-issue-view.service.ts) via existing contracts. | Fixed Evidence still belongs to Resource; server validates before deciding. UI labels and cache remain presentation.                                         |
| Account and Conversation repeated request wiring; Versions and Expense had unused modes | Reuse existing transport, keep seven live Versions sections, remove the uncalled branch and mode.                                                                                                                                                                               | Request identity, cancellation, invalidation, named initialize operation, and all current callers remain.                                                    |
| True shared version, scope, identity, cursor, event, transaction and time protocols     | Keep Core pure; no new service, adapter, port, or compatibility forwarding layer.                                                                                                                                                                                               | Scoped consumer ports retain source authorization; technical composition stays outside Domain.                                                               |

Static inventory: 1829 → 1826 dependency modules, 6713 → 6701 edges, cross-L2 group import edges 65 → 62, registered cross-module mapping entries 43 → 41; no new cycles (generated Router pair unchanged). Interface → Context 395 → 398 is intentional direct public-contract use; Context → Core 449 → 430; Core has no outward application dependency. Product LOC 112362 → 112186; maintained code 145103 → 144927; Core 469 → 316, Interfaces 47493 → 47391, Contexts 52943 → 53022. Source transfer can grow the owner while shrinking the product. Counts are physical lines, exclude generated/router vendor code per baseline scope, Maximum static import path remains 46 edges (generated cycle excluded); this is not runtime call depth.

Evidence: `.data/phase5-20261221` contains per-module before/after inventory, semantic references, hashes, scoped Graphify/Repomix material, and validation logs. All 363 operation inventory entries, 352 contracts, 94 collection names and 103 registered laws remain. Existing direct law coverage does not cover every namespace branch, Notification wrapper or UI path; do not claim proof beyond actual checks. Preserve mixed producer/consumer coordination until its authorization and transaction can be separated without reverse dependencies; no artificial split. A regression restores the affected source, contract and callers together without reverting historical data or weakening tests.

Baseline and candidate mutation campaigns both pass 74 Oracle files / 4914 cases / 4815 killed, zero gaps, unowned or nondeterministic; 262 properties and 29 isolated Emulator E2E cases pass. First concurrent browser run was interrupted by resource exhaustion; the independent retry passed without lowering any threshold. Typecheck, lint, domain/dependency/contract/strategy/docs, format and production build pass.

Phase 5.1: [Account Addressing](../domain/organization.model.md#公開名稱與轉址規格) retains the single existing claim authority; Core shares segment syntax only. Consumer-owned Ports express actual methods (not unused return-type shims); named operations compose concrete adapters directly. Browser HTTP mechanics share one adapter; status-specific contract interpretation stays in Features. Existing operation IDs, transaction and collection paths are unchanged.

### Phase 5.8 · Source authority and vertical distillation

Baseline `63b8fcc`: six physical groups hold twelve distinct business authorities. Retain that distinction; a directory, delivery route or shared transaction is not a Subdomain. The [Subdomain inventory and Context Map](../../src/contexts/domain-map.md) and [actual import registry](../../src/contexts/context-mapping.json) reflect the revised boundaries.

- Organization owns directory composition; Repository and Project supply independently authorized source facts. Sponsor decisions use live management facts rather than importing the governance roster. IAM deletion coordinates source-owned Social and Gist cleanup within the existing transaction.
- Channel owns group interaction eligibility, selection, reply and receipt; Workforce owns participation transitions and checkout event. Notification owns digest settings, group delivery intent, inbox and Watch. Repository owns source eligibility and events; its Pulse consumes only published Workforce observation. Preserve operation IDs, root keys, receipt/retry identities, and transaction boundaries.
- Of the 60 original L2 cross-group imports, 45 remain necessary, 15 original edges are removed or reassigned, and two narrow consumer edges replace actual source requirements (47 total). Do not force zero dependency or merge independent invariants. Notification and personal Profile composition no longer relay navigation and mutation responsibilities through Repository or an intermediate page.
- Keep the independent Reader, Transition, Scope, persistence and replay evidence; malformed duplicate group binding records cannot borrow an unrelated revision. No new writer or standalone Finance/Information Context.

### Phase 5.9 · Model and transaction distillation

Baseline `4804839`; preserve the twelve established authorities and the seventeen business subdomains in [Domain Map](../../src/contexts/domain-map.md). Financial and Information retain independent invariants inside Resource; neither becomes a new context. Repository owns work/version/workflow facts, Channel owns live binding and conversation policy, Workforce owns checkout, and Notification owns recipient state.

- Financial: grant, approval and reversal use one budget/ledger/record settlement sequence within the original attempt; major- and minor-unit expenses share one authorization and claim transition. Points remains an immutable source ledger, not a second finance writer. Finance owns its related query refresh; workflows select scope only.
- Repository: common ancestry import, observed head, merge and immutable workflow result decisions replace repeated checks. Issue and Discussion use the same Comment presentation and existing typed changes without sharing their source authorization or transactions.
- Channel: one owner gate for private evidence and confirmed tools; use the existing live-policy query for paid work and provider-result revalidation. Keep manager capabilities and destination authority separate. Notification uses a single recipient Thread transition while retaining independent assignment, mention and collaboration revisions.
- Preserve source identity, historical receipts, authorization, failure precedence and transaction scopes. No new business capability, shared mutable model or collection. Direct imports of necessary published facts remain legitimate; consolidation must reduce actual decision duplication, not just imports.

### Phase 6.0 · Evidence-led semantic recovery (2026-12-22)

Baseline `bcfc67b9ce02e90dbc886184424a8af15f8d7c78`, original clean `work` tree on the assigned Box; no new worktree. Feature freeze, twelve established Context authorities / seventeen business Subdomains retained. The existing Domain Map, Invariants, contracts and this record remain authoritative. No policy change inferred from directory layout or a search match.

**Inventory rebuilt:** forced Graphify extraction 1,950 code files, 13,804 nodes / 40,701 edges; its unchanged graph carries an older embedded commit marker, not a reliable snapshot identifier. Independent dependency-cruiser: 1,763 modules / 6,523 edges, 47 cross-group edges in 14 pairs, zero violations. Native TS: 1,760 source files, no missing source; Repomix source/test/docs inventory 2,202 files, security scan clean. Interface census: 591 TS files (522 owned); 10,395 broad AST observations (10,176 owned), 6,950 unique owned guard locations, 1,545 candidate locations across 214 files; 1,367 symbol/type resolved and 178 lexical/unresolved. Candidate filtering is not proof of a business decision. The earlier 1,996-candidate definition could not be reproduced; do not compare percentages or treat differences as fixes. Freeze the new 1,545-location baseline. The Workforce panel adjudication records 13 retained positions, five overlapping repaired positions in one decision group, two pending; 18/1,545 adjudicated (1.17%), 1,527 open. Future passes must retain stable baseline identity and classify each candidate before closure.

- Resource Information: fixed references use exact root revision document keys, not a possibly invalid SDK path. Reject non-string, empty or slash-bearing pinned keys before provider read; do not hide provider failure or alter unpinned receipt semantics. Source law RES-REF-01 red (4 failures) then final 32/32; adjacent Extraction 18/18; 15/15 registered domain mutants killed. An isolated removal of the adapter guard fails eight cases (not registration of the adapter as a direct mutation owner). Actual Admin SDK no-network path probe and one Firebase Emulator/Playwright historical Issue evidence scenario pass; revised scenario digest recorded. Resource Oracle review still requires historical coercion characterization and a combined denial/provider-failure witness.
- Workforce: initial UI reconstructed review eligibility from local status/role. Source Workforce now supplies available actions in the activity read model via the same request decision function used by commands; writes independently revalidate. No change to HumanRecord persistence. Fourteen focused properties plus six adjacent properties pass; initial ten red failures, two passes before the projection existed. Keep labels, pending UI state, stale action checks and movement/break logic separate. Direct Oracle ownership for this specific projection and a browser review path remain unproven; two movement/break candidate positions await independent adjudication.
- Repository group delivery: existing organization-only public/unarchived source eligibility now has a single Repository decision. Organization supplies canonical owner identity classification; Channel uses the predicate for its capability registry; Notification relies on that source fact at both enqueue and delivery, while binding, incarnation, presence and capabilities retain separate checks. Old source model fails seven Oracle tests; a synthetic matching binding fails a focused delivery witness. Final REPO-GROUP-01 12/12; 4 generated and 1 authored old-predicate mutant killed, no gaps or unowned in scope; 14/14 focused and adjacent properties. Same law ID, operation and transaction; real LINE or live persisted malformed binding not tested.

**Measured comparison (same worktree):** Graphify code graph 13,804 → 13,824 nodes, 40,701 → 40,757 edges, 566 → 560 communities. The post-scan embedded SHA is HEAD, but worktree changes are uncommitted; graph sources added only the two new properties. Dependency-cruiser 1,763 → 1,763 modules, 6,523 → 6,525 edges; zero removed file-pair edges and two necessary new owner dependencies (Bootstrap → Organization identity, Workforce activity projection → Workforce decision). Cross-L2 remains 47 edges / 14 pairs; the same allowed generated Router cycle pair, no violations. Native AST checks 7,893 → 7,889, cognitive metric 10,853 → 10,843; owned Interface guards 6,950 → 6,933 and candidate scan 1,545 → 1,542 (not completion count). Maintained source delta +36 physical lines across eleven source files; 22 modified files and two new property files, zero deletions. Two decision groups consolidated (Workforce review, Repository group delivery); Resource is an exact-key technical boundary fix, not a separate duplicate decision. Repomix 2,202 → 2,204 packed files; scan no suspicious files detected. See metrics.json for exact per-path counts.

**Final gates:** native product/property/Oracle TypeScript; architecture, domain, generation, dependency, strategy, contract, docs and catalog checks; full lint zero warnings/errors, repository format check, Oracle lint, disk check, build and Git diff check pass. Full properties 46 files / 283 cases; three selected Firebase Emulator / Playwright cases pass (historical Issue evidence, project binding fresh proof, organization schedule/shared repository and personal checkout). The scope-selected source laws and mutation campaigns above passed, but the full repository mutation campaign and full browser suite were not rerun in this batch. Oracle runner internal type-check reported a tsconfig lib recognition warning, separate native TypeScript passed. The pre-existing one domain duplicate remains; catalog 74 Oracle sources / 103 laws and strategy inventory 363 operations / 352 contracts / 94 collections / 48 modules / 42 mappings unchanged. Pending obligations 271, unresolved 238, partial 125 remain open, not additive. No direct Workforce review browser scenario or direct mutation ownership yet. No P0 corruption or live authorization violation proved in this batch; investigation continues.

**Continuation:** start with open P0 isolation, transaction/replay and revocation candidates rather than counting heuristic matches as faults. Next compare read/write movement and break availability and independent adapter failure/replay evidence, and continue position-level inventory. Do not add overlapping historical obligation, unresolved trace and partial-coverage counts into the denominator. Preserve the 363 operation IDs, 352 contracts, 94 collection identities, and existing law identity set. Registered law evidence and a green static check are not proof of all runtime paths.

Evidence: `.data/phase60/` (head, baseline and final scans, exact position ledger, per-slice red/green/mutation logs, review ledger, gate logs). The worktree remains uncommitted; no push, deploy, migration, live LINE test or access of production data. Final scoped gates passed; this phase remains open pending the remaining inventory, full campaign/coverage gaps and any newly discovered regressions.

### Phase 6.1 · Interface nomenclature and composition placement (2026-12-22)

User-directed priority: clarify existing Interface file roles and placement before further business-semantic recovery. Continue the same original `work` tree, preserving Phase 6.0 changes. Native TypeScript and dependency inventory counted all 628 Interface files (591 TS/TSX, including 69 shadcn source files); table/route/file names do not determine domain ownership. Use the role vocabulary in [App guide](../../src/interfaces/app/README.md): named entries, models, views, layouts, route registrations and Page compositions. Preserve framework and transport conventions.

- Fourteen source files renamed with identical pre/post SHA-256 and 48 exact references migrated across 37 non-generated files: three hook/model files formerly named views, four query names actually covering operations, one shell layout, and six registered pages renamed to routes. No alternative aliases or old compatibility files. The virtual route mapping and generated tree were synchronized: 139 imports, 138 IDs/paths/parents and memberships match under filename normalization. The generator reordered three child maps of unique static leaf routes; non-renamed sibling relative order remains unchanged. No external route ID changed.
- Merge an unnecessary two-export lazy forwarding model into resource-search's named Widget entry; the original dynamic imports remain. Normalized dependency comparison after this naming-only pass: 1,763 → 1,762 modules / 6,525 → 6,524 edges, one forwarding edge removed and zero new edges, cross-L2 47 / 14 pairs unchanged. Graphify 13,824 → 13,823 nodes / 40,757 → 40,755 edges / 560 → 516 communities (clustering alone is not boundary proof). Initial all-scope naming gates including production build, native product/property/Oracle types, dependencies/contracts/docs, lint, format, 283 properties, Oracle registry/lint, Graphify and Repomix passed.
- Confirmed-work is cross-source composition, not a Repository Conversation Page: move its presentation into `widgets/confirmed-work/` with a named entry; migrate Calendar, Reminders, Tasks, Announcements and Finance, eliminating the old path. Page provides readonly subject/owners/selected owner scope. Widget retains sign-in fallback, owner selection fallback, source-specific lazy views, subject keys and workflows; it does not import Layout. The move modifies five Pages, adds two files and removes one (+164/−95 physical lines). Targeted native types, contract/dependency checks, seven-file lint/format and 11 properties passed. Independent static comparison confirmed the same view branches and resolved source imports. No business decision consolidated in this Interface-only pass.
- Cross-Page placement review after confirmed-work: 97 Page→Page edges, 24 cross-directory edges to eight target modules. Four confirmed relocation candidates: CheckoutUpdates to its named Widget entry (three callers, existing Finance Feature and lazy boundary; caller supplies shared typed Repository source-link renderer); SlugAddress, PublicAddress and Team link to named Mini App navigation entries. Reuse existing source Feature results, stable ID fallbacks and masks; six SlugAddress callers supply their existing NotFound Page content as a slot, keeping root NotFound and publicTitle priority. Retain repository-version-navigation and repository-versions as related route-family composition; repository-item-navigation and root NotFound placement are not firm defects. No dependency exceptions.
- After ConfirmedWork before the subsequent placement pass, native census 628 files / 591 TS, Pages 131→130 and Widgets 22→23. Graphify 13,830 nodes / 40,778 edges / 556 communities, including new browser test. DepCruise 1,763 modules / 6,528 dependencies; cross-L2 unchanged at 47 / 14 pairs. The direct Widget→Layout edge was removed, but explicit caller injection and named entry increase rather than decrease the total edge count. Full Build, native types, dependency/contract, lint and format (after formatting one renamed import), 46/283 Properties, Oracle lint/registry, Graphify and Repomix (2,206 files) passed.
- A permanent browser regression scenario checks all six renamed routes plus Calendar and Reminders by HTTP, exact path and source-specific view markers. Initial test expected the manager's activity heading in a personal fixture; browser trace and source confirmed the actual personal heading. Corrected the test (no production behavior change), isolated emulator retry passed 1/1. Existing discussion and two session scenarios passed 3/3; these are four selected cases, not the whole browser suite.

- Final placement census: 629 files / 592 TS/TSX, with Pages 126 (124 TS), Layouts 38 (35 TS), Widgets 25 (23 TS), all other areas unchanged. No missing or stale native TypeScript source. Page→Page unique edges 97→87; cross-directory 24→17, eight→four target modules. Checkout placement +50/−40 and navigation +35/−22 physical lines (includes one guide line replacement). Two TypeScript prop-spread order diagnostics in the SlugAddress callers were corrected with the explicit slot after the spread, then final Build and native typecheck both passed. Static source/consumer comparison confirms same render trees and seven Route IDs; no original source Feature or business law changed. Source-code net +87 physical lines versus Phase 6.0 (excludes docs/tests/generated route tree). DepCruise final 1,764 modules / 6,536 dependencies vs 1,763 / 6,525, cross-L2 47 / 14 pairs unchanged and zero violations. Normalized unique file-pairs removed 12, added 23; not all removals are dead dependencies. The additional entry and explicit injection edges are intentional; no business decision consolidation credited. Full properties, Oracle registry/lint and code/contract checks passed.
- Final cross-Page verification: four selected browser scenarios passed across the final runs (Discussion/Notifications, eight deep links, Team public address, organization schedule and personal checkout); two Session cases also passed earlier. New public-address test initially assumed no team slug, but creation commits a generated slug; corrected only the fixture expectation, then verified old address during draft, committed replacement, click/reload and valid unresolved slug error. No direct browser witness for a team without a public address or CheckoutUpdates with an actual financial review row; static equivalence is not full UI evidence. Final full Build/typecheck, dependency/contract, lint/format, 46/283 properties, Oracle registry/lint, docs, route AST and Git diff gates passed. Graphify before→final 13,824→13,832 nodes, 40,757→40,806 edges, 560→540 communities; last forced extraction after test correction detected no topology changes. Repomix 2,207 files, security check clean. Keep the two not-firm placement candidates under evidence-led review, not an obligation to move them.
- Authority for the Phase 6.0 snapshot: full registered Oracle campaign completed non-provisionally on the exact pre-naming tree (snapshot SHA-256 `92abe37ff2f1548c3558a4a36f4cc834e408bf89b0d2f999c978cbfeded88888`), 74 files, 4,936 passing baseline tests, 4,772/4,772 killed mutants, zero gaps/unowned/nondeterministic. This is not a fresh mutation run on the renamed tree; Oracle source code was not altered in the naming batch.
- Frozen semantic baseline remains 1,545 candidate positions. Repository read-only adjudication added 36 retains and three inconclusive positions; two Workforce movement/break positions were confirmed as a query/action mismatch with command rejection intact, awaiting behavior repair. Together with prior 18 adjudicated positions, 56/1,545 (3.62%) adjudicated, 1,489 remaining to adjudicate; two confirmed positions are not repaired. The new file-role inventory is separate, never counted as closed semantic candidates. No new confirmed P0 or live-data action.

Evidence: `.data/phase61/naming/`, `.data/phase61/confirmed-work/`, `.data/phase61/naming-final/`, `.data/phase61/checkout-placement/`, `.data/phase61/interfaces-naming-discovery/`, `.data/phase61/placement-final/`, `.data/phase61/navigation/`, `.data/phase61/full-oracle.*`, and the read-only ledgers in `.data/phase61/{inventory-discovery,workforce-discovery,p0-discovery}/`. Work remains uncommitted and the governance cycle remains open.

### Phase 6.2 · Page composition and route-only capability entry points (2026-12-22)

User-directed review of `src/interfaces/app/pages` on the original `work` tree at baseline `32dbdc4`. Read the App Architecture, App/Page/Layout/Workflow guides, source Feature entries, native route tree, release references, actual consumers and existing acceptance tests. This batch is placement and distillation, not a change to business decisions or authorization.

- Native TypeScript census: 124 Page TS/TSX modules (80 native Routes, 32 complete-screen files, 10 views, 2 models); all 124 transitively reachable from the generated route tree, with no missing or stale source. An absent menu link is not a proof of dead code. `/rich-menu` is a documented editing/export entry point; Project Insights currently shows explicit unavailable content and is linked in the project shell. The latter is a functionality gap, not an orphan. Keep the global entry's intentional null dispatch and pre-existing URL redirects; external route contract retirement requires separate authorization.
- Rich Menu and Geolocation now mount their own Feature directly from the native Route. The former's existing section wrapper and the latter's heading are owned by their respective standalone tool; remove the redundant Rich Menu page and its stale release-input file reference. No native release or deployment. Preserve both URLs, all editor interactions, layout markup, draft/export behavior and explicit GPS consent.
- Remove six single-use synchronous Page forwarding files: owner projects, repository linked projects, repository views, files list, file details and pulse. Route owns search/navigation and reads the established scope Provider; retain resource keys, branch-specific file content callback, revision hash, canWrite/canEdit mapping and original Feature entry. Keep genuinely shared or independently lazy Page compositions (including Versions). Collapse Home's separate lazy forwarding module into its actual Page, preserving the lazy import.
- Move LINE account/resource selection and group-binding coordination out of Global Pages to `workflows/line-management/` (named public entry, lazy project step, source Feature operations). Home provides current subject/directory, link slots and success navigation; workflow preserves selection keys, query/error states and existing create/bind sequencing. No direct Layout dependency. Move shared issue/discussion/pull sharing navigation into the Repository Layout namespace; all three consumers still share only the confirmed public address, not the current URL. Update Page and Workflow guides.
- Final source census: 585 Interface TS/TSX (592 before); Pages 124→113 (all reachable), Route 80→80, Page 32→25, views 10→6, models 2→2. Removed 11 files from Pages: eight dissolved, three relocated; added four TS/TSX files outside Pages (one is the named Workflow entry). No changes to generated route tree or Vite route mapping. Net source changes +516/−582 physical lines (−66, excluding documentation/tests/generated files). DepCruise 1,764→1,757 modules, 6,536→6,528 dependency records, 6,148→6,140 unique source-target pairs (41 removed, 33 added); Page→Page unique pairs 87→74 and cross-directory 17→14. Graphify 13,832→13,822 nodes, 40,806→40,775 edges, 540→537 communities. No Context ownership/authorization changes or business duplicates credited. Repomix packed 2,200 files with its security check clean.
- Build, native product/property/Oracle types, dependency/domain/docs and contract gates, Rich Menu native tests (2/2), 46 property files / 283 tests, 74-file/103-law Oracle registry and Oracle lint passed. Initial lint found one inline type-only import; separated the type import and full lint retry passed. Full registered mutation campaign was not repeated for this structural-only batch. Selected Playwright emulator suite passed 10/10 (information 5, navigation 2, LINE management 3), including old direct URLs and tool view markers, file detail/recovery, committed Team navigation and reload, separate binding confirmation/reload and consumed-proof rejection. No live LINE or production-data test; no browser witness for every individual retained route (e.g. owner projects) or actual device positioning.

- Subsequent Rich Menu scope review: the optional browser editor is traceable to the initial commit, stores local drafts and exports artifacts only; no current native menu item or App layout/navigation consumes its route, and versioned CLI/CI production rendering and publication do not import it or consume drafts. The sole inbound editor PNG call reaches its dedicated RPC/Bootstrap/preview renderer. These are potential product-tool retirement candidates (339 current source lines across eight files), not proven unused by external users. The documented `/rich-menu` URL and retained protocol `app/richMenu.renderPng` require explicit retirement authorization; preserve native definition/render/publisher and existing aliases. Removing even editor-only validation from a native release-input file could trigger publication, requiring separate release control. No source deletion or live release in this review.

Evidence: `.data/phase62-pages/` (frozen before/after dependency and Graphify JSON, native inventories, comparison, Repomix pack, gate logs). Original tree retained; no commit, push, deployment, production access or migration in this batch. The semantic candidate ledger remains 56/1,545 adjudicated, 1,489 remaining, with two confirmed Workforce positions awaiting repair. Page placement counts do not contribute to semantic completion.

### Phase 6.3 · Retire the MINI App Rich Menu editor (2026-12-22)

User approved retiring the editor URL and protocol and pushing the completed Page cleanup and editor retirement on the original `work` tree. The production LINE Rich Menu is separately versioned and compiled by the native source and CLI. The original editor only saved local drafts; no current official menu cell, App navigation or production publisher consumed those drafts. No account-specific or production data was accessed.

- Remove the eight editor modules present after Phase 6.2 (four Feature files, Route, PNG RPC, Bootstrap forwarder and preview renderer), the editor-only draft type and validator, obsolete single-grid geometry and definition helper, and the unconsumed custom source parameter. Derive the renderer's compiled definition type from the native compiler, retain source tile validation, native Alias and layout constraints, and all 18 business destinations. Remove browser Integration allowlisting for the native renderer/compilation modules.
- Explicitly retire only `/_mini-app/rich-menu` (public `/rich-menu`) and `app/richMenu.renderPng`; update virtual route, generated tree, preserved RPC ID map, operation inventory and obligation (363→362 operations, no other removal). Remove 25 unreferenced editor/legacy message keys from both locales. Synchronize release verification inputs, App/LINE guides, proposal and historical ADR link; no compatibility forwarders. Old localStorage drafts are not read or destroyed.
- Same worktree, no extra checkout. Local `check:rich-menu` before and after passed (2/2). All ten native release artifact SHA-256 hashes (three JSON, SVG, PNG and manifest) match exactly. Production Rich Menu workflow already makes push verification-only: publish requires explicitly authorized manual workflow dispatch; do not invoke it. Native source cleanup can be detected as an unpublished release-input change, although artifact bytes are unchanged. No deployment or LINE publication.
- DepCruise 1,757→1,749 modules, 6,529→6,502 dependency records, 6,140→6,116 unique pairs (24 removed, zero added). The record count differs by one from the previous extraction; use this batch's frozen preimage. Pages 113→112, all reachable from the generated Route Tree. Route IDs 138→137 (only approved editor removed); Graphify 13,822→13,799 nodes, 40,775→40,643 edges, 537→551 communities. No new business decision, no new Context or ownership transfer. Net production source change −404 physical lines versus the Phase 6.2 working tree (excludes documentation, translations, tests and generated Router); eight removed modules, no added modules. The two locales lose 25 keys each.
- Build, dependency, contract, native tests, Oracle registry/lint/types, 46 property files / 283 tests and full lint/format passed. Initial native typecheck identified the SDK definition's optional size; derive the precise definition from nativeMenus instead of broadening the type, then retry passed. Final selected Playwright navigation suite passed 2/2, including the old editor URL now resolving to the normal not-found view for the isolated fixture, and retained deep links, Team public address/reload and original tools. The previous 10 selected emulator cases passed before this separately authorized retirement; no live production verification or fresh mutation campaign in this structural-only phase.

Evidence: `.data/phase63-rich-menu/` (preexisting patch and scope, before/after native hashes, dependency and graph JSON, comparison, gate logs). Semantic adjudication remains 56/1,545; the two previously confirmed Workforce findings are untouched.

### Phase 6.4 · Expose architecture violations mechanically (2026-12-22)

User-directed scope: configure Oxlint, Knip and Dependency Cruiser first and expose existing violations without changing source business behavior, weakening checks, or deleting candidates. Use the existing `work` tree. A separate Repository addressing migration is concurrently changing production files; do not attribute its changes to this batch.

- Dependency Cruiser: retain L2 adapter isolation, existing layer/port/core and public-entry constraints; add L3 private persistence Adapter isolation using registered active owner names. Do not infer L3 from inbound HTTP/RPC address segments. On the measured graph (1,756 modules, 6,537 dependency records), the new rule reports two IAM → Organization private Adapter imports (`iam-line-identity` → `organization-username`, `iam-profile` → `organization-ownership`); `pnpm check:dependencies` exits 2. Same-owner adapter dependencies remain allowed by this rule. Grouped Context cycles and unqualified transport adapter ownership still require registered relationship/semantic review; do not infer a prohibited business cycle from a grouped graph alone.
- Oxlint: enforce SDK boundaries in Domain, Application, Ports, Contracts and Interfaces, including type imports, with the existing error gate. Full `pnpm lint:prepared` checks 1,946 files, exits 1, and reports five existing Firestore imports in four Interface files (account access-signal, achievements, repository issue-template view and source); they are structural findings, not independently confirmed business defects.
- Knip: its previous Playwright auto-discovery loaded the emulator-only config and aborted (exit 2). Explicit Playwright test entry selection and a normal config-file entry preserve analysis without executing that setup. Register the real enterprise-team emulator check invoked in CI. Remove five blanket Context API/RPC and shadcn entry patterns. The final report exits 1: 29 file, 6 dependency, 91 export and 3 exported-type candidates (129 findings; 82 records). All 29 reported files are under interfaces/shadcn. Review actual and retained consumers before deletion; do not change ignore lists to silence findings.
- Existing Verification CI runs lint, dependency validation and Knip independently after successful setup; their nonzero results fail CI. Knip is last so its findings do not suppress otherwise runnable tests. No additional dependencies, production source changes, business decisions, external operations or Oracle law changes in this tooling-only batch. No commit or push authorized for this batch. Red gates are intentional evidence of outstanding work, not failed tool configuration.

Evidence: `.data/phase64-boundary/` (baseline, graph, Knip JSON, lint and dependency exit logs). Semantic adjudication remains 56/1,545; the two Workforce candidates remain open. New structural findings and dead-code candidates require classification before being counted as verified fixes. Registry adjudication: 29 shadcn files and 57 named exports are intentionally retained under the local registry contract; six reported packages are imported exclusively by those retained files. Keep their reports visible rather than removing required provider dependencies or suppressing the findings. The remaining 37 application-owned export/type candidates were all resolved using native TypeScript LSP 7.1.2, with no references in a different file (three Oracle owner strings and other lexical matches are not imports). Thirty-six have same-file consumers; `CanReadAccount` has only its definition. Preserve business behavior, Oracle source names, and published contract obligations during a later encapsulation review. No source changes or verified fixes credited.

### Phase 6.5 · Enforce Interfaces, Bootstrap and Core boundaries (2026-12-22)

User-directed configuration-first scope on the original `work` tree: keep errors visible, remove legacy allowances, and do not repair, delete or change business implementations in this batch.

- Dependency Cruiser: App RPC imports belong to Features only; remove the two former Project and Repository direct Layout Loader allowances. Interfaces cannot import Context application/persistence APIs. Retain the existing layer, Context, public entry and cycle rules. The full graph (1,757 modules, 6,541 dependency records) reports four errors (exit 4): two previous IAM → Organization private persistence imports and two newly reported direct Layout RPC imports. The latter remain migration candidates, not a change to their read/authorization behavior.
- Oxlint: retain provider restrictions in Interfaces; forbid direct React Query imports in Pages/Widgets and allow only provider composition imports in Layouts and cache coordination imports in Workflows. Bootstrap rejects direct provider SDK imports including types and direct presentation dependencies. Core restricts external imports to the existing Valibot structural schema at its owning file; relative imports must remain inside Core under the existing graph rule. Detect selected global effects and clock/entropy member access. Full lint: 1,947 files, 17 errors, zero warnings (exit 1); five previous Interface Firestore imports and 12 newly reported Bootstrap Firestore type imports. Core has no reported violation. SDK type imports are boundary review candidates, not evidence of actual direct database operations.
- Knip: remove internal Bootstrap public and Repository composition entry roots, retaining the actual worker root. Include additional authored TS/JS extensions. It reports 29 files, 6 dependencies, 92 exports, 4 exported types (131 findings, exit 1), including two newly visible Bootstrap candidates: `readIssueParticipantPage` and `Principal`. The prior registry retention and source contract adjudication still apply; no removal authorized.
- Isolated fixtures using the actual rules: lint rejects nine intended import/effect violations and allows Feature query access, Layout Provider composition, Workflow cache coordination, Core-relative imports and the admitted Valibot dependency. Dependency Cruiser rejects all three intended edges (Layout → RPC, Page → persistence API, Core → Context) and allows Feature → RPC. A separate probe confirms literal dynamic imports and re-exports are reported, while inline TypeScript import types and argumentless `new Date()` are not detected by these Oxlint rules; use native semantic review for those and indirect effects. No source graph changes intentionally made; no new Oracle laws, build, business tests, commit, push, or release. Independent docs validation passed.

Publication update: user authorized pushing the configuration and documentation. The GitHub App initially rejected the CI Workflow change because its installation lacked `workflows` permission. The later GitHub-authorized workflow publication succeeded at `c968071`; the independent Knip step is now published.

Evidence: `.data/phase65-boundary/` (full lint, dependency and Knip reports, docs log, isolated rule fixtures). Semantic adjudication remains 56/1,545, and there are no new verified repairs; these reports expand the candidate ledger, not the completion numerator.

### Phase 6.6 · Recover Workforce participation interval decisions (2026-12-22)

Two confirmed P2 positions from Phase 6.1 shared a root cause: the Human panel inferred break and
movement actions from historical open records, while commands evaluated current pairing and time.
History can remain open without the current pointer, with a future start, or without a corresponding
global journey. The previous read and command disagreed; no unauthorized write or live data
corruption was demonstrated.

- Workforce now provides target-bound `availableIntervalActions` from its transaction's current
  break and movement pointers and, when needed, the corresponding global journey. The extracted
  [participation interval
  aggregate](../../src/contexts/operations/domain/workforce-participation-interval.aggregate.ts)
  supplies the same interval pairing/time predicate and movement classification to the query and
  commands. The Human panel renders those actions, checks selected target identity, and retains
  historical navigation, refresh and unknown-outcome behavior. Commands still independently
  revalidate authorization, pairing, time and receipts before writing. No new Port, operation ID,
  persisted schema, transaction boundary or external HTTP contract change. The internal RPC read
  projection adds the discriminated capability list. Archived reads omit pointer/journey lookups;
  active lists make at most two pointer reads, two paired record reads and one movement read in the
  existing Firestore adapter (static bound, not measured production reads).
- Regression: 12 independently specified cases failed before implementation and all pass after; 36
  focused and adjacent property cases pass (three files). The isolated private Firebase Emulator /
  Playwright test proves a future-start break hides both start and end intents without changing its
  open record or pointer; after restoring valid time, ending succeeds and clears the pointer. One
  browser case passed. The two new [interval laws](../oracles/workforce/participation-interval.md)
  pass 1,313 tests; final isolated scoped mutation run 80/80 killed, zero gaps, zero unowned or
  nondeterministic. All 76 Oracle baseline files pass (6,277 cases); the entire repository mutation
  campaign was not rerun. Register 1,313 case and 80 killed-mutant minimums in the baseline.
- Native product typecheck, property and Oracle TypeScript, focused lint, domain check and Oracle
  registry passed. The earlier docs gate passed; the final expanded docs gate is red after
  concurrent formatting and document-governance rule changes (30 governance errors plus formatting
  and Markdown lint findings, including the existing document conventions). Concurrent Repository
  REST / architecture work reports 140 REST contract findings and 20 dependency errors (1,758
  modules / 6,543 edges), none of the latter on Workforce edges. Do not suppress them. No full build
  or all-Playwright run claimed.
- Measured source change: five existing production files modified, one new aggregate, no deleted
  file, +164/−89 physical lines (+75 net); three new tests (property, Oracle, browser). Two
  previously confirmed Interface positions repaired and verified through a single owner rule group.
  Graphify compared to the last stored snapshot: 13,799→13,956 nodes, 40,643→41,162 edges, 551→565
  communities; the final extraction includes the browser test and concurrent work and cannot isolate
  the batch's dependency delta. Graphify reports partial extraction of the concurrently changed
  REST OpenAPI tool; it is not a complete semantic graph. Focused Repomix pack produced without
  suspicious files; source authority and references checked in the original tree. No unnecessary
  dependency-edge removal credited.

Evidence: `.data/phase66-workforce/` (red/green cases, final Oracle summary, static checks, emulator
output, Graphify pair, Repomix and dependency JSON). Frozen semantic baseline stays 56/1,545
adjudicated (3.62%), 1,489 remaining: both previously confirmed pending Workforce positions are now
verified repaired (2/2 for this batch, not a repository-wide repair rate). Continue on the
outstanding mechanical boundary findings and remaining semantic inventory. No production access,
deployment, commit or push in this batch.

### Phase 6.7 · Remove IAM → Organization private persistence imports (2026-12-22)

Two Phase 6.4/6.5 structural findings are now repaired, using the existing registered authorities.
Organization owns the namespace and effective roster; IAM owns registration's identity, draft and
profile removal; Social decides status eligibility and expiry. A physical user document does not
establish ownership of all its fields.

- The LINE registration adapter accepts the existing registration name-store capability
  (`binding`, `reserve`) instead of importing the private Organization adapter. Its Bootstrap
  entry binds the existing Organization username provider to the same attempt's opaque scope.
  The current registration use case still decides the outcome, reserves the name and creates the
  identity and profile in one transaction. Existing name keys, receipts and replay are unchanged.
- The existing Account profile dependency provider injects effective Organization membership into
  the profile-status persistence adapter. The source read still uses the same scope as the
  profile write, and Social's existing decision still accepts or refuses before mutation.
  Clearing status and absent-profile paths do not read Organization. No additional Port,
  Adapter, database write, schema, operation ID or public contract. Further physical custody
  review of Social fields in the IAM adapter remains distinct from this wiring repair.
- Exact direct file-pair comparison: two prohibited private IAM → Organization adapter edges
  removed, replaced by two authorized Bootstrap → source provider imports; zero net edges
  removed among these files. Full dependency graph: 1,763 modules / 6,586 edges, 18 errors,
  zero `persistence-adapter-own-context` errors (previous snapshot 20 total, two of that rule).
  Graphify 13,956→13,986 nodes, 41,162→41,310 edges, 565→560 communities. The concurrent REST
  OpenAPI tool still reports partial extraction. Unrelated concurrent changes mean neither full
  graph delta is attributable solely to this batch.
- Existing Oracle baselines: registration 56, username 14, profile edit 10, all 80 pass.
  No business law or mutation source changed, so no new mutation claim. Three isolated Firebase
  Emulator / Playwright tests pass: the unchanged LINE registration signed payload test and
  replay-to-MINI-App identity/username test, plus the new direct source-operation status case
  with current membership, subsequent revocation, unchanged denied record and clearing.
  Local simulated inline reply emitted an HTTPFetchError despite successful registration and
  identity assertions; live LINE reply delivery was not established. Native product typecheck,
  focused lint, domain check and Git diff check passed, and Repomix packed 14 files with no
  suspicious files. No full build or complete browser suite claimed.
- Four production files modified, +29/−8 physical lines (+21 net); one Emulator test added.
  Two verified mechanical boundary findings resolved, not additional frozen semantic
  candidates. No new duplicate business decision credited; frozen semantic inventory remains
  56/1,545 adjudicated (3.62%), 1,489 remaining. No commit, push, deployment or live data access.

Evidence: `.data/phase67-governance-wiring/` (source-pair comparison inputs, Oracle, Emulator,
native typecheck, lint/domain, Repomix and graph evidence). Continue on the remaining mechanically
reported boundary issues with the same authority and transaction review.

### Phase 6.8 · Remove direct SDK type coupling in Bootstrap (2026-12-22)

Bootstrap obtains the client type from the existing Firebase provider through
`AdminFirestore`. Default arguments and the bound issue provider retain inference.
The twelve composition modules no longer import Firestore from the SDK or depend on
the position of a client parameter in another function. The provider still owns the
native client. No database port, transaction or storage change is required.

### Phase 6.9 · Enforce paired journeys

Workforce creates a journey at check-out with a destination. Matching check-in
completes it. Cancellation requires a matching local record and global journey.
The standalone Human start and end commands are removed, including receipt replay.
A missing destination cannot enable a direct end or cancellation. Normal check-out
without a journey and independent break pairing remain supported.
