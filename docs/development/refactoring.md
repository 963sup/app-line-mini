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
| A failed refresh retained payloads, an upload could run under a later session and success-only refresh missed lost acknowledgements.                                                               | [File queries](../../src/interfaces/app/features/resource/file/resource-file-query.model.ts) use the existing viewer and repository prefix, file or list discriminator and the active Repository generation scope where available. The form submits its expected subject.                                                                                                            | [Cache tests](../../tests/properties/properties-file-query.test.ts) check denial, scope change and settlement. The picker withholds revisions when the selected summary disappears. |
| Knowledge, confirmed conversation evidence and announcements shared vocabulary.                                                                                                                    | Keep their existing distinct owners. Reuse the entry policy, transactional dependencies and contract projection. Confirmed group rules do not pass through the knowledge publication lifecycle.                                                                                                                                                                                      | RES-KNOW-01 and [Channel cases](../../tests/properties/properties-attachment-confirmation.test.ts) cover withdrawal, lost evidence, confirmation, revoked access and replay.        |

### Runtime paths and effects

| Caller and inbound adapter                                            | Use case, port and composition                                                                                                                                                                                     | Commit, projection and client effect                                                                                                                                                                                                                                                                     |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Files route, file form, TanStack write-file function                  | writeFileForActor checks the trusted subject. publishRepositoryFile obtains source access and calls publishFileRevision. WriteFile binds a single scoped writer.                                                   | Stage immutable bytes first. Recheck owner, version when supplied, generation and write role in the transaction. Create the revision and set the head together. Refresh the original subject and repository family on settlement, including conflict and unknown result. No offline or automatic replay. |
| Files and evidence picker, read-files RPC, authenticated GET download | readFiles receives ReadFiles.list or history. resolveStoredFile calls storedFile with the actor and both identifiers in one read snapshot. downloadRevision reads only that object's path.                         | RES-READ-01 distinguishes authorized empty inventory, missing history and provider failure. History keeps legacy inline content. Download exposes name and bytes. Reads emit no event.                                                                                                                   |
| File extraction, extract-work-items RPC                               | extractWorkItemsForActor supplies extractionWriter and the existing Storage and recognition adapters. RES-EXT-01 checks distinct pinned pairs, preflight, active generation and final permission.                  | The provider can already have processed input before a late denial. Suppress partial results. Only explicit document save enters Repository version control.                                                                                                                                             |
| Issue evidence RPC, issue list, detail and graph                      | manageIssueEvidence uses the Repository writer and the same contentFileRevisionExists source as Financial and Knowledge, each in its own authorized transaction. Neither requires a synthetic WorkReference.        | Repository owns issueEvidence. A revision does not edit an Issue, expense or disbursement. Their original source operations control refresh and settlement.                                                                                                                                              |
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

<a id="尚未完成"></a>

## Outstanding work

| Owner                        | Current status and risk                                                                                                                                                                                                                                 | Evidence for closure                                                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Channels and source Contexts | The [use case semantics review](verification/use-case-semantics.md#尚需證明的風險) still requires manual comparison of untyped callbacks, compatibility dispatch, and business conditions in persistence, as well as verification of actual read costs. | Compare authorization, retries, and failure outcomes for each path. Remove duplicate decisions and add tests for production entry points. |
| Release owner                | Simulations cannot prove production platform settings.                                                                                                                                                                                                  | Retain evidence from physical devices, external services, and recovery exercises per the [pre-release checks](#發布前核對).               |

<a id="執行順序"></a>

## Execution order

| Batch                             | Scope                                                                                                                                                                                                                                                                 | Acceptance criteria                                                                                                                                                                                     |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 Baseline                        | Use the authorized baseline. Compare the [operation inventory](operations.md), collection registers, roles, routes, query keys and direct dependencies by identity.                                                                                                   | Compare file cycles and Context-level type and value dependencies separately. Compare each ID, verification requirement, output, status code, and data key individually. Totals alone are insufficient. |
| 1 Binding                         | Trace Channel’s manageLineGroup and GroupBindingSettings through Account wiring to Firestore. Gradually move decisions out of the wiring while retaining source eligibility and capability windows.                                                                   | Only one concurrent binding succeeds. Bot departure, resource generation changes, revocation, stale evidence, and retries never produce a second success record.                                        |
| 2 Group operations                | Trace the LINE handoff separately from the MINI App confirmation. Channel supplies binding evidence, Workforce owns target selection and interaction receipts, Repository provides workplace access facts and Workforce records accepted activity.                    | Each attempt shares one opaque TransactionScope. Retries take effect once. Rejection or rollback produces no success reply.                                                                             |
| 3 Reliable delivery               | Separate Inbox receipt, Outbox scheduling, and the LINE protocol. The source decides recipient eligibility. The technical layer handles leases, acknowledgments, and retries.                                                                                         | Test partial batch failures, expired leases, unknown outcomes, duplicate pushes, and cancellation. Keep external calls outside retryable transactions.                                                  |
| 4 Conversations and announcements | Check conversation evidence in Channel, daily capacity in Channel.Conversation, fixed revisions in Resource.Information, announcements in Repository and personal read receipts in Notification. Locate native transaction use in archiving, digest, and tool wiring. | Never reuse stale data after revocation, withdrawal, or a source version change. Confirmation and delivery each have a single source. Cost and resource writes follow their source contracts.           |
| 5 Technical boundaries            | Hand over persistence, integration, and messaging implementations with existing consumers one at a time. Keep Bootstrap free of native transaction dependencies and verify authorization and SDK boundaries.                                                          | For each handover, rewire consumers, remove old paths, and update dependency diagrams and positive and negative tests in the same batch. Add forwarding layers only for concrete needs.                 |
| 6 Rich Menu                       | List the 18 buttons from production definitions. Record menu position, action, intent, operation or navigation target, identity, denial outcome, readback, and tests for each.                                                                                        | Verify all 18 individually. Test destination and return for navigation, and authorization, idempotency, and persistence for writes. List unwired items as gaps without inventing operations.            |
| 7 Release readiness               | Verify affected entry points on physical devices and in staging. Identify the release owner, alerts, and rollback version.                                                                                                                                            | Review authorization denials, retries, pending job backlogs, and read costs. Simulation evidence alone cannot establish real-platform acceptance.                                                       |

Batches 1 through 3 build a single business flow with regression coverage in sequence. Inventory for batch 4 may start early. Delivery cutovers must preserve batch 3 semantics. Add batch 5 dependency checks as each batch progresses. Inventory for batch 6 can start immediately, with the full journey tested at the end. Telegram retains only the existing private-chat /ping. Adding Callback Query or Mini App capabilities requires separate requirements.

<a id="每批如何交付"></a>

## Delivering each batch

1. Fix the starting SHA, scope, and consumers. Read the applicable AGENTS and Override files first and compare them with authoritative contracts. Confirm package behavior with Context7 and pinned versions. Use Graphify to identify candidate paths and the native TypeScript LSP, AST, and type checker to verify actual references.
2. Establish baselines for rejection, concurrency, retries, and readback first. Use Oracles to explore independently modelable invariants and add minimal counterexamples to the permanent tests. Reuse existing Ports when their technical interfaces meet the need.
3. Update code, public contracts, mappings, documentation, and tests in the same batch. Run formatting, type, lint, and architecture checks and relevant tests. Verify the production build and bundle when changes affect frontend loading. Run the Emulator with isolated ports and temporary data. Run Playwright in batches with one worker to avoid memory contention with large builds.
4. Compare the changes with actual side effects. Remove temporary Overrides only after their work is complete and verified. After committing, verify the remote SHA before removing the batch worktree. Record unverified platforms and residual risks.
5. Stop the release on cross-tenant reads, ineffective revocation, duplicate writes, public contract drift, or unauthorized data migration. Revert the batch with a new commit while preserving existing receipts and event identities. Resolve unknown delivery outcomes before deciding whether to retry. For data format changes, also prepare bidirectional compatibility, backups, and a recovery drill.

<a id="發布前核對"></a>

## Pre-release checks

This round establishes regression coverage and simulation evidence only. The [18-button acceptance matrix](integrations/line/README.md#18-個按鈕的驗收對照) distinguishes routing, source operations, and physical-device evidence. Record the following evidence in a single release record before deploying to production.

| Responsible role       | Evidence to verify                                                                                                                                                                                                      | Stop conditions                                                                                                               |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Release owner          | Record the on-call person’s name, candidate SHA, deployment environment, last successful version, and rollback drill. Test login, revocation, and cross-tenant isolation in staging on the same version.                | Missing owner, version mismatch, unauthorized access, or duplicate writes                                                     |
| LINE integration owner | On a physical device using the test Channel, open each menu tile and return, switch tabs, reread after denial, leave the group, and retry. Also test rescheduling, multimedia, and daily digests with the actual model. | Invalidated evidence remains visible, notification recipients differ from expectations, or the same action takes effect twice |
| Operations owner       | Under consistent load, compare authorization denials, retry counts, Firestore reads, the longest pending times in `lineJobs` and `lineDeliveries`, and unconfirmed counts. Verify that alerts reached on-call staff.    | Persistent queue growth, retries beyond the safe window, or unexplained deviations from baseline read volume                  |

Keep acceptance pending until physical-device, staging, and alert delivery evidence is available. During rollback, preserve original receipts and events according to the delivery steps on this page. Check the last successful version on the deployment platform separately. The code baseline alone does not establish which version is deployed in production.
