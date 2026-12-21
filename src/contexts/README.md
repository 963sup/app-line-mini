<a id="限界上下文目錄"></a>

# Bounded Context Directory

## Choose the authority

| Decision                                  | Start here                                                                                        |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Identify the business owner               | [Domain Map](domain-map.md), then the charter below                                               |
| Place a component or verify a transaction | [Architecture](ARCHITECTURE.md)                                                                   |
| Identify a direct consumer                | [Static imports](context-mapping.json). Follow the named contracts below for runtime composition. |
| Change responsibility                     | [Handover evidence](responsibility-transfer.md)                                                   |
| Resolve an outstanding discrepancy        | [Open gaps](../TODO.md#contexts)                                                                              |

Use the cases below as navigation examples. For current terms, decisions and published behavior, follow the [owning model and invariants](../../docs/domain/README.md).

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Start with the [Architecture and consistency boundaries](ARCHITECTURE.md). Use the Domain Map and source contracts to verify dependencies and transactions.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    subgraph Boundary["Context adapters"]
    direction TB
    Channel["LINE or Telegram"] --> In["inbound · verification and conversion"]
    In --> Intent["Inbound Port · named intent"]
    Intent --> UseCase["Source use case"]
    UseCase --> Need["Outbound Port · required capability"]
    Need --> Store["outbound/persistence · data mapping"]
    Need --> Provider["outbound/integrations · protocol conversion"]
    Need --> Delivery["outbound/messaging · reliable delivery"]
    end
    Root["Bounded Contexts"]
    Root --> N2["IAM · Identity, authorization and invitations"]
    Root --> Org["Organization · Accounts and membership"]
    Root --> Gist["Gist · Personal publications"]
    Root --> N4["Repository · Repositories, work, collaboration and announcements"]
    Root --> N5["Project · Inclusion and planning"]
    Root --> Workforce["Workforce · 出勤、移動、班表、假別及更正"]
    Root --> Social["Social · 公開資料、追蹤、贊助頁與收藏"]
    Root --> Recognition["Recognition · 成就判定與首次授予"]
    Root --> Channel["Channel · 端點、配對、綁定、會話與證據"]
    Root --> Notification["Notification · 訂閱、提醒、摘要、收件匣與已讀"]
    Root --> N9["Resource · Five inputs including AI assistance"]
```

<a id="領域文件閱讀索引"></a>

## Domain documentation

[業務決策索引](../../docs/domain/README.md) 根據 [strategy.json](strategy.json) 的有效模組生成。模型定義業務詞彙、生命週期與責任邊界。不變量記錄操作限制、拒絕條件及驗收案例。集合持有者由 [collections.json](collections.json) 唯一登記。

<a id="從需求找到修改點"></a>

## Find Change Locations from Requirements

先從操作或畫面追到契約，再以檔名前綴找到模組。對照該模組的模型與不變量，確認寫入者、讀者及交易內重驗條件。從組裝層追到持久化實作和測試。

[Domain Module Map](domain-map.md#domain-module-map) · [Public Entry Points](#公開入口) · [Named Cross-domain Contracts](#具名跨域契約) · [Context Mapping](context-mapping.json)

See [Evolution Sequence](domain-map.md#建議實施順序與未決事項) for responsibilities requiring decisions after the first batch. In wired domains, Project per-project roles and fields, resource query indexing and ranking, and Repository manual Workflows each have independent activation conditions. See the charters and models in each row for corresponding specifications.

<a id="從既有-operation-id-找來源"></a>

### Find Sources by Existing Operation ID

Published IDs retain original prefixes. One prefix may correspond to different sources; first consult the [Operation Inventory](../../docs/development/operations.md#傳輸入口與意圖的雙向對照) by complete operation, then locate use cases. The `*` in the table represents the same operation group.

| Operation ID                                                                            | Current Source and Change Entry Point                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `interaction.groupBinding.*`                                                            | [Channel](../../docs/domain/channel.invariants.md#ports) manages capability windows; the LINE adapter handles platform protocols.                                                                                                                                                                                                                                                                          |
| `conversation.digestSubscription.*`                                                     | [Notification](../../docs/domain/notification.invariants.md#ports) decides subscriptions and summary windows.                                                                                                                                                                                                                                                                                              |
| `explore.resources.browse`                                                              | [Repository Public Browsing](collaboration/application/repository-browse-resources.query.ts) determines publishable summaries.                                                                                                                                                                                                                                                 |
| `explore.resources.search`, `explore.resources.listGlobal`                              | [Account Directory](governance/application/organization-search-directory.query.ts) provides candidate scope and list cursors. Bootstrap composes source queries for [Search](../bootstrap/operations/account/search/account-search-resources.server.ts) and [Lists](../bootstrap/operations/account/all/account-list-global-resources.server.ts) separately, with Repository and Project independently authorizing. |
| `notification.inbox.read`, `notification.setNoticeState`, `notification.subscription.*` | [Notification](../../docs/domain/notification.invariants.md#ports) manages notification threads, personal state, and repository watching.                                                                                                                                                                                                                                                                  |
| `notification.sourceReminder.*`, `notification.discussionAnnouncementRead.*`            | [Notification](../../docs/domain/notification.invariants.md#ports) determines deadlines and versions using current sources.                                                                                                                                                                                                                                                                                |
| `knowledge.knowledgeEntry.*`                                                            | [Resource.Information Knowledge Entries](../../docs/domain/resource.invariants.md#ports-9) manages drafts, evidence verification, publication, and withdrawal.                                                                                                                                                                                                                                         |

<a id="擴充案例將專案草稿轉成-issue"></a>

### Extension Example: Convert a Project Draft to an Issue

| Design Question                         | Current Decision and Verifiable Entry Points                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bounded Context and Ubiquitous Language | [Project Draft Issue](../../docs/domain/project.model.md#language) is draft content, with Item ID locating inclusion. [Repository Issue](../../docs/domain/repository.model.md#language) is source work, and Issue number is unique only within a repository.                                                                                                                                                                                                                                                                                                                                                                          |
| Domain Module and Domain Model          | [project-item](../../docs/domain/project.model.md#domain-planning-project-item) maintains [Inclusion Identity](../../docs/domain/project.model.md#model), and [issue](../../docs/domain/repository.model.md#domain-issue-cases) maintains [Source Work](../../docs/domain/repository.model.md#model). If only changing inclusion presentation, start from Project queries.                                                                                                                                                                                                                                                                                          |
| Context Map and Context Mapping         | [Repository provides Issue, Project consumes](domain-map.md#context-map上下文關係). Call direction is reversed; Project [Conversion Port](collaboration/ports/outbound/project-convert-draft-issue.out-port.ts) obtains capabilities through [Source Wiring](../bootstrap/operations/repository/repository-collaboration.server.ts). Only new direct cross-domain imports require corresponding import registrations.                                                                                                                                                                                              |
| Aggregate Boundary                      | [Conversion Contract](collaboration/contracts/project-item-convert-draft-issue.contract.ts) retains original Item ID. Project management eligibility, destination repository creation eligibility, Issue creation, and Item update succeed in one transaction; both domains keep their own models and write permissions. Use Integration Cases to check concurrency, revocation, and retries after removal. |

For extensions, first describe which fact changes, who rejects it, and which writes must disappear together on failure. When retaining the same language and lifecycle, first find an existing module. When independent rules appear, add a named module within the source domain. Only when the same term needs different models and responsibilities can evolve independently should a new Context be evaluated; document [Collaboration Patterns](domain-map.md#context-mapping-patterns) and handoff conditions.

When adding a Context, register [Fact Ownership and Exclusion Scope](domain-map.md#bounded-contexts界限上下文), the source index above, and the module map together. When adding, moving, or removing direct Domain module directories, also update the directory links for the corresponding source rows in [Domain Module Map](domain-map.md#domain-module-map). Run `pnpm check:dependencies` for import boundaries. Compare directories, source documentation and direct imports manually. Whether aggregates sufficiently preserve invariants remains a source specification and transaction test decision.

<a id="七項業務操作語意"></a>

## Seven Business Operation Semantics

Derive use cases from actual behavior rather than frameworks, screens, or tables. These seven are shared analysis language and acceptance dimensions, not fixed execution order, data structures, or required individual code modules.

| Semantic                 | Essential Question                                                                  | Design and Ownership                                                                                                                                                                                                                                                                                     |
| ------------------------ | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor (Acting Principal) | Who is acting, and on whose behalf?                                                 | The server establishes Principal from trusted credentials; named system work uses its trusted execution context, and anonymous work follows explicit public policy. Caller-provided identity, selected account, or resource Owner must not replace the actual actor.                                     |
| Resource                 | What resource is affected, and where does it actually belong?                       | Source Context resolves actual resource and Scope by stable identifiers and relationships. On creation, resolve target container and intended resource; do not assume nonexistent resources already have IDs.                                                                                            |
| Action                   | What behavior does the user or system intend to complete?                           | Named Command/Query of source Application; HTTP method, RPC, UI, and Webhook are entry points, not substitutes for business intent.                                                                                                                                                                      |
| Authorization            | Is this Actor eligible to perform this Action on this Resource?                     | IAM and source use cases evaluate effective identity, membership, roles, permissions, visibility, and access policies; default deny except named anonymous policies.                                                                                                                                     |
| Policy (Business Rules)  | Even if eligible, does the behavior comply with business rules?                     | Source Domain/Application maintains preconditions, valid relationships, invariants, and governance restrictions. IAM's own Policy still refers to access and governance policies; this model does not move or redefine existing domain terms.                                                            |
| State                    | What are the current facts, what may be read, and how do they change after success? | Query returns results according to visibility without changing business facts; Command calculates or executes legal transitions using source rules, verifying prerequisite state and versions within atomic consistency boundaries as required. A rejection must not cause the rejected business effect. |
| Event                    | What actually happened?                                                             | Source Context defines meaningful domain facts and required events; when reliable delivery is required, save business state and pending events atomically, then deliver after commit. Do not treat request intent, failure, or unconfirmed results as success facts.                                     |

Conceptually, commands may commit only when applicable authorization and business rules hold and required state conditions are valid. Authorization and Policy may share necessary facts but cannot substitute for one another. Queries do not necessarily produce domain events; unchanged state need not generate success events. Business-significant read facts or rejection records follow existing source specifications independently. This model does not require identical seven parameters, objects, or files for all operations, and introduces neither generic Operation Engine, Policy Engine, nor mandatory Event Sourcing.

<a id="開發與驗收範例關閉-issue"></a>

### Development and Acceptance Example: Close an Issue

- Actor: Verify actor → Resource: Locate Issue by stable ID and actual ownership; Resource: Locate Issue by stable ID and actual ownership → Action: close Issue → Authorization: Source/IAM permits closing?; Authorization: Source/IAM permits closing? (Yes) → Policy: Closable state, valid CloseReason, matching version?
- Authorization: Source/IAM permits closing? & Policy: Closable state, valid CloseReason, matching version? (No) → Reject overwrite; Policy: Closable state, valid CloseReason, matching version? (Yes) → State: Open → Closed, update version; State: Open → Closed, update version (source requires and commit succeeds) → Event: issue.closed available for delivery, retries follow contract.

Source entry points: [Named Use Cases](collaboration/application/repository-manage-issue.command.ts), [State Rules](collaboration/domain/repository-issue.aggregate.ts), [Issue Domain Guide](../../docs/domain/repository.model.md#domain-issue-cases). Acceptance selects valid operations, unauthorized operations, authorized operations violating rules, and applicable version conflicts/retries/concurrency by actual use case, checking responses, authoritative state, and required events. These seven semantics may be recorded directly in existing charters, contracts, and tests, without per-operation forms or mechanical document generators.

<a id="目錄結構"></a>

## Directory Structure

See [Architecture](ARCHITECTURE.md#現行目錄).

<a id="職責矩陣"></a>

## Responsibility Matrix

See [Domain Map](domain-map.md#bounded-contexts界限上下文) for global subdomain classification, Context inventory, fact ownership, and exclusion boundaries. Detailed business semantics, delivery, and use cases follow each Context's charter and terminology.

<a id="靜態依賴"></a>

## Static Dependencies

Verify against the [Cross-boundary Dependency Matrix](../../docs/development/architecture.md#跨邊界依賴矩陣), `AGENTS.md`, and [Architecture Check Guide](../../docs/development/verification/ast.md). Identify consumer categories through public entry points below. For cross-domain static imports, use [Direct Import Registration](context-mapping.json) to locate consuming files and source contracts. For runtime injection or subscription, use [Named Cross-domain Contracts](#具名跨域契約) to find Bootstrap wiring. See [Context Structure Guide](../../docs/development/architecture.md#context-構件安置) for placement of internal Context components.

<a id="內部構件分類"></a>

## Internal Component Classification

See [Architecture](ARCHITECTURE.md#構件放置與職責).

<a id="程式安置決策樹"></a>

## Code Placement Decision Tree

See [Architecture](ARCHITECTURE.md#依賴邊界).

<a id="公開入口"></a>

## Public Entry Points

| Public Surface           | Designated Consumers                                                                         |
| ------------------------------------- | -------------------------------------------------------------------------------------------- |
| contracts/<module>-public.api.ts       | Other individually registered Contexts, and Bootstrap and Infrastructure required for wiring |
| contracts/<module>-client.api.ts      | App / Browser and required transport mapping                                                 |
| contracts/<module>-application.api.ts | Bootstrap named use case composition                                                         |
| contracts/<module>-persistence.api.ts | Ports and data protocols required by Infrastructure and Bootstrap                            |
| contracts/*.contract.ts    | HTTP / RPC inbound Adapters; existing Features and Bootstrap limited to types or Schemas     |

Each Context provides only actually needed entry points. See [Public Contracts and Dependency Inversion](../../docs/development/architecture.md#context-公開契約與依賴反轉) for consumption limits. Do not expose entire private directories. Source contract public models must not reverse-import consumers. Operation implementation follows the [Operation Contract Guide](../core/operation/README.md).

<a id="命名規範"></a>

## Naming Conventions

Use the vocabulary in the owning model. Use kebab-case directories and files, PascalCase types, and camelCase functions. Commands, Queries, and named composition use specific business verbs and resource roots; avoid vague public value exports such as execute, parse, or perform. Maintain compatibility of published Operation IDs, resource identifiers, events, and wire formats. See [Directory Classification Rules](../../docs/development/architecture.md#context-構件安置) for more.

<a id="業務狀態與一致性管理"></a>

## Business State and Consistency Management

| Mode                           | Static Dependencies                                               | Runtime                                                                       |
| ------------------------------ | ----------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Pure contract                  | A → B public contract                                             | Use source semantics, types, or pure policy                                   |
| Synchronous query/command      | A → own Port; Bootstrap → B public use case and A public Port     | Inject named B capability; B maintains source policies                        |
| Integration event              | B Handler → A public event; Bootstrap → event, Handler, and Bus   | A commits source state and reliable delivery record; Bus delivers to B        |
| Same-transaction collaboration | Bootstrap → public Ports, use cases, and Adapters of both parties | Share transaction scope when necessary; respective data owners read and write |

- Bootstrap → Context A: Compose dependencies and execute use case
- Context A → Injected Port of A: Request source fact or capability
- Injected Port of A → Context B public capability: Call according to named contract
- Context B public capability → Context B public capability: Source authorization and invariants
- Context B public capability → Injected Port of A: Source result
- Injected Port of A → Context A: Map result
- Context A → Context A: Own business policy
- Context A → Bootstrap: Result

Root data collection ownership follows [the collection registry](collections.json); no-collection or undelivered cases are explicitly documented in charters. Direct access to other Contexts' private collections is prohibited. Share transactions only for strong consistency needs; irreversible external side effects must not run within retriable transaction callbacks. Reliable events are accepted using source commit, destination deduplication, and retry tests. Synchronous calls, events, and transactions are separate collaboration modes; bidirectional Runtime flow does not permit static cycles.

<a id="具名跨域契約"></a>

## Named Cross-domain Contracts

<a id="現行協作案例"></a>

### Current Collaboration Examples

- Repository.Activity check-out is delivered to [Finance Review](../../docs/domain/resource.invariants.md#domain-financial-governance), and Two-person Acceptance covers Actions through Points readback.
- [Check-out Rates](../../docs/domain/resource.invariants.md#domain-financial-governance) are configured by Finance in repository budgets, with estimates fixed in pending review cases.
- Finance budgets and financial intents use Account affiliation, IAM Owner evaluation, Repository ownership and full read rights, and Resource.Information fixed revisions in one transaction. Points accepts named financial transaction sources; direct issuance checks root budget activation and does not access private Points data. Production activation follows charters and release acceptance. [Finance Port](../../docs/domain/resource.invariants.md#domain-financial-ports) · [Points Port](../../docs/domain/resource.invariants.md#domain-financial-points-ports)

- Channel checks bindings and presence in the same transaction, with conversation module determining collection scope and source version. Group chat policies, review, and summaries retain the original transaction. [Wiring](../bootstrap/operations/line-messaging/line-messaging-line-conversation.server.ts) · [Port](../../docs/domain/repository.invariants.md#ports)
- Channel and Financial use the same Repository snapshot to verify full read access, Owner eligibility, and ownership generation. Resource.Information [Knowledge Entries](../../docs/domain/resource.model.md#domain-information-knowledge-entry-cases) and Finance receipts verify fixed file revisions in the same repository under their respective rules.
- Repository.Issue saves cross-repository follow-up work receipts and destination Issues in one commit. Project draft conversion uses the same source creation contract. [Cross-repository Follow-up Work](../../docs/domain/repository.invariants.md#ports-6)

<a id="account-群組綁定與來源用例"></a>

### Account Group Binding and Source Use Cases

Channel manages [resource groups](communication/application/channel-manage-line-group.command.ts) and resolves [Resource Scope](communication/application/channel-resolve-line-resource.query.ts). Bootstrap injects capabilities within the same transaction. IAM evaluates management eligibility from Account ownership facts. Channel determines [Group Chat Collection Scope](../../docs/domain/channel.invariants.md#ports-2) by valid bindings and presence, Channel resolves [bound interaction eligibility](communication/application/channel-group-check-in.command.ts) from current binding and source facts, and Workforce determines [participation eligibility](operations/application/workforce-eligible-participation.query.ts), and Repository determines [Group Notification Eligibility](../../docs/domain/repository.model.md#scope-34). Failure of any source read aborts that query.

### Account × IAM

This is the shared roster transaction of Account and Access modules inside IAM.

- **MUST** add the actor as a member and direct Owner assignee when creating an Enterprise or Organization, committing with the same account version. Removing members revokes direct Owner; rejoining requires reassignment. Reread and confirm on version conflict. [Composition Point](../bootstrap/operations/account/account-ownership.server.ts)
- **MUST** require effective Owners to have both effective membership in that account and direct Owner assignment. Enterprise and Organization must each retain at least one effective Owner after ownership transfer, member departure, and role revocation. All three mutations share account version checks. Concurrent Mutation and Revocation Acceptance
- **MUST** invalidate permissions based on a membership or role relationship when it is revoked; where additional valid authorizations exist, IAM evaluates remaining evidence.
- **MUST** have Account persist versioned membership rosters, Teams, and direct Owner assignments; IAM uses them and source resource role assignments to decide eligibility, committing eligibility changes through source-provided Ports.

<a id="account--repositoryproject-的寫入交易"></a>

### Account × Repository / Project Write Transactions

- **MUST** have Repository and Project check within their own write transactions through [Account Public Contract](../bootstrap/operations/account/account-collaboration.server.ts) that individual owners still exist or organization owner versions still match. Actor authorization follows IAM decisions; source Contexts maintain resource invariants.

### Account × Repository

- **MUST** confirm the Owner is User or Organization according to Account-provided account kind when creating or transferring Repository.

Repository IssueClosed is also delivered to Account via [Subscription Composition](../bootstrap/events/bootstrap-repository-event-bus.server.ts). Account independently determines personal first achievements, with retries reproducing the same effect only. Acceptance

### Account × Project

- **MUST** confirm the Owner is User or Organization according to Account-provided account kind when creating Project. Current container commands cover renaming, closing, reopening, and deleting; transfer requires a separate use case.

### IAM × Repository

- **MUST** have IAM evaluate role assignments and Outside Collaborator-specific resource authorization using target resources, ownership, and visibility provided by Repository.

### IAM × Project

- **MUST** evaluate Project and referenced resource read access separately; a Project may reference multiple Repositories, and project access cannot expand source resource permissions.

<a id="iam--repository-收件匣"></a>

### IAM × Repository Inbox

- **MUST** apply current authorization even when opening old notifications after revocation takes effect.
- **MUST NOT** obtain additional source resource permissions or protected content through notifications, subscriptions, or watching.

<a id="iam--資源查詢"></a>

### IAM × Resource Queries

- **MUST** subsequent queries respect effective revocation even when indexes are not yet updated.

### Repository × Project

- **MUST** have Repository and Project handle same-owner navigation and cross-repository inclusion jointly under the [Project Navigation and Inclusion Contract](../../docs/domain/project.model.md#scope-8).
- **MUST** keep source number ownership scope when locating resources across domains.
- **MUST** commit draft conversion with Project management eligibility and Repository's own Issue creation eligibility. Write source and Item in the same transaction; determine retries by original Item. [Contracts and Acceptance](../../docs/domain/project.invariants.md#ports)
- **MUST** ensure the ProjectItem can still identify the same resource through stable references after Repository rename or transfer.

<a id="repository-協作收件匣"></a>

### Repository Collaboration Inbox

Repository publishes named collaboration occurrences for Issues, Pull Requests, and Discussions. Notification uses consumer Ports to obtain event-time participant candidates and current read rights, deciding receiving effects such as mentions, participation, subscriptions, Watch, and reviews. Source writes and pending deliveries commit together; each page's consumption effects and cursor commit together. [Collaboration Use Cases](communication/application/notification-receive-collaboration.handler.ts)

- **MUST** have Repository provide IssueEdited source facts; Notification uses named source reads to check recipient eligibility and update personal Threads under its own mention policies. Source facts contain no historical content and grant no read permission. [Mention Use Cases](communication/application/notification-receive-issue-mention.handler.ts)

- **MUST** provide Repository `IssueClosed` events in Published Language. [Notification group delivery use cases](communication/application/notification-line-group-issue-closed.handler.ts) are independent of personal inboxes. Repository supplies current source eligibility; Channel supplies binding, capability window and presence facts. Notification coordinates the delivery intent and rechecks before sending. Bootstrap [Registers Subscriptions](../bootstrap/events/bootstrap-repository-event-bus.server.ts), while LINE Adapter handles transport and retries.

<a id="repository--資源查詢"></a>

### Repository × Resource Queries

Repository provides lists by Owner and minimal search summaries obtained through direct authorization. Resource queries preserve source scope and read rights when merging results. Candidate persistent indexing follows [Global Resource Specification](../../docs/design/collaboration/global-resource-views.md).

<a id="project--account-個人提醒"></a>

### Project × Account Personal Reminders

- **Current collaboration.** [Source Deadline Reminders](../../docs/domain/iam.invariants.md#ports) synchronously read Project date fields when checking subscriptions; [Account](../../docs/domain/iam.model.md#model) determines UTC deadlines. Marking as read only changes notification receipts.

- **Candidate collaboration.** Project activity events are not wired; if activated and notification contains referenced item content, check source read rights under IAM decisions.

<a id="project--資源查詢"></a>

### Project × Resource Queries

- **MUST** apply Project and source resource visibility separately when search covers Projects or their items.
- **MUST NOT** display source summaries the user cannot read merely because they can find a Project.

<a id="開發範例"></a>

## Development Examples

| Requirement                                | Placement                                                                          |
| ------------------------------------------ | ---------------------------------------------------------------------------------- |
| Valid Issue closure and source events      | Repository Domain / Application                                                    |
| Project includes source Issue              | Project Application; validate under source contract                                |
| Owner and role eligibility                 | Organization account facts, Access policies, and source transactions               |
| LINE group binding and collection policies | Channel binding and collection policies; platform protocols remain Infrastructure  |
| IssueClosed notification                   | Repository Event Handler; Repository public events                                 |
| Search result authorization                | Repository and Project independently decide under source rules and IAM eligibility |

<a id="變更與驗收流程"></a>

## Change and Acceptance Flow

1. Confirm activation in the source charter. Find the relevant model, Port and module verification cases.
2. Record the operation, actor eligibility and initial data.
3. For acceptance, compare the response with a fresh source read. For rejection, verify that protected data remains unchanged and undisclosed.
4. Record operation and test paths, expected and observed results, and remaining gaps. Schedule a change only for a confirmed discrepancy.

Acceptance cases guide test design; actual delivery stage follows source charters.

<a id="驗收"></a>

## Verification

Find source charters and acceptance cases through the [Domain Documentation Reading Index](#領域文件閱讀索引). First verify affected rules, use cases, and public contracts. Verify transactions and cross-domain collaboration in an isolated emulator, covering revocation, contention, rollback, and retries.

## Review order

Read the [current facts](domain-map.md), [target membership](strategy.json), then [handover obligations](responsibility-transfer.md). A charter-only L2 directory supplies review rules. It cannot host an application service or grant access.

See the [decision trace](../../docs/architecture/adr/0009-decision-trace.md) and [review queries](../../scripts/README.md#decision-trace) before transferring responsibility. Unresolved profiles remain review work.
