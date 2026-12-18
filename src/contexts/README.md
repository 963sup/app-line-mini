<a id="限界上下文目錄"></a>

# Bounded Context Directory

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Start with the [Domain file trees and consistency boundaries](ARCHITECTURE.md). Use the Domain Map and source contracts to verify dependencies and transactions.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Bounded Contexts"]
    Root --> N2["IAM · Accounts, relationships, access, and invitations"]
    Root --> N4["Repository · Repositories, work, collaboration, announcements, and conversations"]
    Root --> N5["Project · Inclusion and planning"]
    Root --> N9["Resource · Operational inputs"]
```

Subpaths: [iam](iam/README.md#diagram-overview) · [project](project/README.md#diagram-overview) · [repository](repository/README.md#diagram-overview) · [resource](resource/README.md#diagram-overview).

Account, Relationship, and Access are capabilities within IAM. Repository owns announcements and source access. Resource.Intangible owns conversation evidence, confirmed items and digests. The following uses these names to distinguish module responsibilities. Cross-domain collaboration takes place through public contracts.

<a id="領域文件閱讀索引"></a>

## Domain Documentation Reading Index

| Context / Delivery             | Scope                  | Charter                          | Ubiquitous Language                   | Domain Model                 | Operations and Acceptance   | Root Collections                                   |
| ------------------------------ | ---------------------- | -------------------------------- | ------------------------------------- | ---------------------------- | --------------------------- | -------------------------------------------------- |
| IAM / Current                  | `iam/AGENTS.md`        | [Charter](iam/CONTEXT.md)        | [Terminology](iam/language.md)        | [Model](iam/model.md)        | [Port](iam/ports.md)        | [Inventory](iam/firestore-collections.json)        |
| Repository / Current           | `repository/AGENTS.md` | [Charter](repository/CONTEXT.md) | [Terminology](repository/language.md) | [Model](repository/model.md) | [Port](repository/ports.md) | [Inventory](repository/firestore-collections.json) |
| Project / Current              | `project/AGENTS.md`    | [Charter](project/CONTEXT.md)    | [Terminology](project/language.md)    | [Model](project/model.md)    | [Port](project/ports.md)    | [Inventory](project/firestore-collections.json)    |
| Resource / Four Resource Types | `resource/AGENTS.md`   | [Charter](resource/CONTEXT.md)   | [Terminology](resource/language.md)   | [Model](resource/model.md)   | [Port](resource/ports.md)   | [Inventory](resource/firestore-collections.json)   |

[Domain Map](domain-map.md) maintains strategy and implementation sequence. Charters cover scenarios, boundaries, delivery, and activation criteria; language documents cover naming and translation; models cover invariants, state, and persistence; Ports cover operation traceability, contracts, wiring, and acceptance. Current published behavior follows source code contracts and tests; collections follow each Context's firestore-collections.json. Responsibility changes must follow [Migration Acceptance](../../docs/development/architecture.md#變更與驗收).

<a id="從需求找到修改點"></a>

## Find Change Locations from Requirements

- Known clue (business fact) → Identify owner in Domain Module Map; Identify owner in Domain Module Map → Distinguish authoritative and derived data using model.md; Known clue (screen, HTTP, or RPC) → Trace input contract through ports.md or operation inventory.
- Trace input contract through ports.md or operation inventory → Trace Bootstrap composition, source use cases, and tests; Distinguish authoritative and derived data using model.md → Identify consumers through public entry points; Trace Bootstrap composition, source use cases, and tests → Identify consumers through public entry points.
- Identify consumers through public entry points (technical implementation) → Infrastructure; Identify consumers through public entry points (source authorization, fixed evidence, reliable events, or atomic commits) → Trace to provider through named cross-domain contracts; Trace to provider through named cross-domain contracts → Check direct imports against Context Mapping.
- Identify consumers through public entry points → Record test inputs and source observations before and after operation in design review.

[Domain Module Map](domain-map.md#domain-module-map) · [Public Entry Points](#公開入口) · [Named Cross-domain Contracts](#具名跨域契約) · [Context Mapping](context-mapping.json)

See [Evolution Sequence](domain-map.md#建議實施順序與未決事項) for responsibilities requiring decisions after the first batch. In wired domains, Project per-project roles and fields, resource query indexing and ranking, and Repository manual Workflows each have independent activation conditions. See the charters and models in each row for corresponding specifications.

<a id="從既有-operation-id-找來源"></a>

### Find Sources by Existing Operation ID

Published IDs retain original prefixes. One prefix may correspond to different sources; first consult the [Operation Inventory](../../docs/development/operations.md#傳輸入口與意圖的雙向對照) by complete operation, then locate use cases. The `*` in the table represents the same operation group.

| Operation ID                                                                            | Current Source and Change Entry Point                                                                                                                                                                                                                                                                                                                                    |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `interaction.groupBinding.*`                                                            | [IAM Ownership](iam/ports.md#渠道綁定與交互) manages capability windows; the LINE adapter handles platform protocols.                                                                                                                                                                                                                                                    |
| `conversation.digestSubscription.*`                                                     | [Repository Group Chat Summaries](repository/ports.md#群聊摘要) manages subscriptions and summaries.                                                                                                                                                                                                                                                                     |
| `explore.resources.browse`                                                              | [Repository Public Browsing](repository/application/queries/repository/browse-resources.ts) determines publishable summaries.                                                                                                                                                                                                                                            |
| `explore.resources.search`, `explore.resources.listGlobal`                              | [Account Directory](iam/application/queries/directory/) provides candidate scope and list cursors. Bootstrap composes source queries for [Search](../bootstrap/operations/account/search/search-resources.server.ts) and [Lists](../bootstrap/operations/account/all/list-global-resources.server.ts) separately, with Repository and Project independently authorizing. |
| `notification.inbox.read`, `notification.setNoticeState`, `notification.subscription.*` | [Repository Collaboration Inbox and Watch](repository/CONTEXT.md#協作收件匣與關注) manages notification threads, personal state, and repository watching.                                                                                                                                                                                                                |
| `notification.sourceReminder.*`, `notification.discussionAnnouncementRead.*`            | [Account Personal Reminders and Announcement Read State](iam/ports.md#個人提醒) determines deadlines and versions using current sources.                                                                                                                                                                                                                                 |
| `knowledge.knowledgeEntry.*`                                                            | [Resource.Information Knowledge Entries](resource/ports.md#知識條目) manages drafts, evidence verification, publication, and withdrawal.                                                                                                                                                                                                                                 |

<a id="擴充案例將專案草稿轉成-issue"></a>

### Extension Example: Convert a Project Draft to an Issue

| Design Question                         | Current Decision and Verifiable Entry Points                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bounded Context and Ubiquitous Language | [Project Draft Issue](project/language.md) is draft content, with Item ID locating inclusion. [Repository Issue](repository/language.md) is source work, and Issue number is unique only within a repository.                                                                                                                                                                                                                                                                                                                                                                                        |
| Domain Module and Domain Model          | [project-item](project/domain/project-item/) maintains [Inclusion Identity](project/model.md), and [issue](repository/domain/issue/) maintains [Source Work](repository/model.md). If only changing inclusion presentation, start from Project queries.                                                                                                                                                                                                                                                                                                                                              |
| Context Map and Context Mapping         | [Repository provides Issue, Project consumes](domain-map.md#context-map上下文關係). Call direction is reversed; Project [Conversion Port](project/application/ports/out/project-item/convert-draft-issue.ts) obtains capabilities through [Source Wiring](../bootstrap/operations/repository/collaboration.server.ts). Only new direct cross-domain imports require corresponding import registrations.                                                                                                                                                                                              |
| Aggregate Boundary                      | [Conversion Contract](project/contracts/operations/project-item/convert-draft-issue.contract.ts) retains original Item ID. Project management eligibility, destination repository creation eligibility, Issue creation, and Item update succeed in one transaction; both domains keep their own models and write permissions. Use [Integration Cases (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/project-item/convert-draft-issue.test.ts) to check concurrency, revocation, and retries after removal. |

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

Source entry points: [Named Use Cases](repository/application/commands/issue/manage-issue.ts), [State Rules](repository/domain/issue/issue.ts), [Issue Domain Guide](repository/domain/issue/README.md). Acceptance selects valid operations, unauthorized operations, authorized operations violating rules, and applicable version conflicts/retries/concurrency by actual use case, checking responses, authoritative state, and required events. These seven semantics may be recorded directly in existing charters, contracts, and tests, without per-operation forms or mechanical document generators.

<a id="目錄結構"></a>

## Directory Structure

Create components as needed. Domain rules reside in `domain/<business-module>/`. The same module's writes, reads, and event handling are placed in `application/commands/`, `application/queries/`, and `application/event-handlers/`, respectively. In-domain use case coordination resides in `application/services/`, interfaces in `application/ports/{in,out}/`, and externally exposed types and operations in `contracts/`. Place tests under `tests/` by domain, use case, or integration scope.

<a id="職責矩陣"></a>

## Responsibility Matrix

See [Domain Map](domain-map.md#bounded-contexts界限上下文) for global subdomain classification, Context inventory, fact ownership, and exclusion boundaries. Detailed business semantics, delivery, and use cases follow each Context's charter and terminology.

<a id="靜態依賴"></a>

## Static Dependencies

Verify against the [Cross-boundary Dependency Matrix](../../docs/development/architecture.md#跨邊界依賴矩陣), `AGENTS.md`, and [Architecture Check Guide](../../docs/development/verification/ast.md). Identify consumer categories through public entry points below. For cross-domain static imports, use [Direct Import Registration](context-mapping.json) to locate consuming files and source contracts. For runtime injection or subscription, use [Named Cross-domain Contracts](#具名跨域契約) to find Bootstrap wiring. See [Context Structure Guide](../../docs/development/architecture.md#context-構件安置) for placement of internal Context components.

<a id="內部構件分類"></a>

## Internal Component Classification

| Component                         | Placement and Responsibility                                                 |
| --------------------------------- | ---------------------------------------------------------------------------- |
| Aggregate / Entity / Value Object | domain/ business module; classify by lifecycle, identity, and invariants     |
| Domain Policy / Service           | domain/; expresses business rules, no I/O                                    |
| Domain Event                      | events/ under owning domain/ module; internal source semantics               |
| Command / Query / Event Handler   | application/; named use cases, queries, event consumption                    |
| Inbound / Outbound Port           | application/ports/{in,out}/; defined by the Context requiring the capability |
| Integration Event                 | Published by source Context via contracts/index.ts                           |
| Transport Contract                | contracts/operations/; Valibot schema, stable Operation ID                   |
| Tests / Charter / Language        | tests/, CONTEXT.md, language.md; verify and define business boundaries       |

- **MUST** name domain files using the Context's ubiquitous language. Place internal events under `domain/<domain-module>/events/`. When publishing to other Contexts, define integration events in `contracts/events/` and export from `contracts/index.ts`.
- **MAY** select subdirectories in the diagram as needed for protocol and implementation. Create directories when adding the first implementation.

Do not divide Aggregates by database table or technical SDK, or create empty directories, generic Aggregate Base Classes, or global Buses for formal completeness.

<a id="程式安置決策樹"></a>

## Code Placement Decision Tree

- Add or change a component → Specific business fact or use case?; Specific business fact or use case? (No) → Choose Core / App / Routes / Infrastructure / Environments by responsibility; Specific business fact or use case? (Yes) → Select source Context by charter and ubiquitous language.
- Select source Context by charter and ubiquitous language → Rule, model, or legal state transition?; Rule, model, or legal state transition? (Yes) → domain/; Rule, model, or legal state transition? (No) → Named operation, query, or event consumption?
- Named operation, query, or event consumption? (Yes) → application/; Named operation, query, or event consumption? (No) → Needs external capability or I/O interface?; Needs external capability or I/O interface? (Yes) → application/ports/; implementation remains external.
- Needs external capability or I/O interface? (No) → Other consumers need public contract?; Other consumers need public contract? (Yes) → contracts/; select entry point by consumer; Other consumers need public contract? (No) → Stay in original business module or reassess responsibility.

For cross-domain work, first identify fact owners, consumers, contract direction, authorization, consistency, errors, and tests, then confirm using [Named Cross-domain Contracts](#具名跨域契約). Do not move business rules to Bootstrap or Core merely because an operation involves two domains. New Contexts require recognizable business language and responsibility boundaries; do not create one merely for a new tool, page, or technical platform.

<a id="公開入口"></a>

## Public Entry Points

| Public Surface           | Designated Consumers                                                                         |
| ------------------------ | -------------------------------------------------------------------------------------------- |
| contracts/index.ts       | Other individually registered Contexts, and Bootstrap and Infrastructure required for wiring |
| contracts/client.ts      | App / Browser and required transport mapping                                                 |
| contracts/application.ts | Bootstrap named use case composition                                                         |
| contracts/persistence.ts | Ports and data protocols required by Infrastructure and Bootstrap                            |
| contracts/operations/    | HTTP / RPC inbound Adapters; existing Features and Bootstrap limited to types or Schemas     |

Each Context provides only actually needed entry points. See [Public Contracts and Dependency Inversion](../../docs/development/architecture.md#context-公開契約與依賴反轉) for consumption limits. Do not expose entire private directories. Source contract public models must not reverse-import consumers. Operation implementation follows the [Operation Contract Guide](../core/operation/README.md).

<a id="命名規範"></a>

## Naming Conventions

Follow each Context's language.md. Use kebab-case directories and files, PascalCase types, and camelCase functions. Commands, Queries, and named composition use specific business verbs and resource roots; avoid vague public value exports such as execute, parse, or perform. Maintain compatibility of published Operation IDs, resource identifiers, events, and wire formats. See [Directory Classification Rules](../../docs/development/architecture.md#context-構件安置) for more.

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

Root data collection ownership follows each Context's firestore-collections.json; no-collection or undelivered cases are explicitly documented in charters. Direct access to other Contexts' private collections is prohibited. Share transactions only for strong consistency needs; irreversible external side effects must not run within retriable transaction callbacks. Reliable events are accepted using source commit, destination deduplication, and retry tests. Synchronous calls, events, and transactions are separate collaboration modes; bidirectional Runtime flow does not permit static cycles.

<a id="具名跨域契約"></a>

## Named Cross-domain Contracts

<a id="現行協作案例"></a>

### Current Collaboration Examples

- Repository.Activity check-out is delivered to [Finance Review](resource/domain/financial/governance.md#簽退審核), and [Two-person Acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/activity.spec.ts) covers Actions through Points readback.
- [Check-out Rates](resource/domain/financial/governance.md#簽退費率) are configured by Finance in repository budgets, with estimates fixed in pending review cases.
- Finance budgets and financial intents use Account affiliation, IAM Owner evaluation, Repository ownership and full read rights, and Resource.Information fixed revisions in one transaction. Points accepts named financial transaction sources; direct issuance checks root budget activation and does not access private Points data. Production activation follows charters and release acceptance. [Finance Port](resource/domain/financial/ports.md) · [Points Port](resource/domain/financial/points/ports.md)

- Content checks bindings and presence through Account in the same transaction, with conversation module determining collection scope and source version. Group chat policies, review, and summaries retain the original transaction. [Wiring](../bootstrap/operations/line-messaging/line-conversation.server.ts) · [Port](repository/ports.md)
- Content and Finance use the same Repository snapshot to verify full read access, Owner eligibility, and ownership generation. Resource.Information [Knowledge Entries](resource/domain/information/knowledge-entry/README.md) and Finance receipts verify fixed file revisions in the same repository under their respective rules.
- Repository.Issue saves cross-repository follow-up work receipts and destination Issues in one commit. Project draft conversion uses the same source creation contract. [Cross-repository Follow-up Work](repository/ports.md#跨庫後續工作)

<a id="account-群組綁定與來源用例"></a>

### Account Group Binding and Source Use Cases

Ownership manages [resource groups](iam/application/commands/ownership/manage-line-group.ts) and resolves [Resource Scope](iam/application/queries/ownership/resolve-line-resource.ts). Bootstrap injects capabilities within the same transaction. IAM evaluates management eligibility from Account ownership facts. Content determines [Group Chat Collection Scope](repository/CONTEXT.md#群聊與證據) by valid bindings and presence, Human determines [Check-in Eligibility](resource/application/queries/human/authorize-bound-check-in.ts), and Repository determines [Group Notification Eligibility](repository/CONTEXT.md#line-群組通知). Failure of any source read aborts that query.

### Account × IAM

This is the shared roster transaction of Account and Access modules inside IAM.

- **MUST** add the actor as a member and direct Owner assignee when creating an Enterprise or Organization, committing with the same account version. Removing members revokes direct Owner; rejoining requires reassignment. Reread and confirm on version conflict. [Composition Point](../bootstrap/operations/account/ownership.server.ts)
- **MUST** require effective Owners to have both effective membership in that account and direct Owner assignment. Enterprise and Organization must each retain at least one effective Owner after ownership transfer, member departure, and role revocation. All three mutations share account version checks. [Concurrent Mutation and Revocation Acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/ownership.test.ts)
- **MUST** invalidate permissions based on a membership or role relationship when it is revoked; where additional valid authorizations exist, IAM evaluates remaining evidence.
- **MUST** have Account persist versioned membership rosters, Teams, and direct Owner assignments; IAM uses them and source resource role assignments to decide eligibility, committing eligibility changes through source-provided Ports.

<a id="account--repositoryproject-的寫入交易"></a>

### Account × Repository / Project Write Transactions

- **MUST** have Repository and Project check within their own write transactions through [Account Public Contract](../bootstrap/operations/account/collaboration.server.ts) that individual owners still exist or organization owner versions still match. Actor authorization follows IAM decisions; source Contexts maintain resource invariants.

### Account × Repository

- **MUST** confirm the Owner is User or Organization according to Account-provided account kind when creating or transferring Repository.

Repository IssueClosed is also delivered to Account via [Subscription Composition](../bootstrap/events/repository-event-bus.server.ts). Account independently determines personal first achievements, with retries reproducing the same effect only. [Acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/issue-achievement.test.ts)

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

- **MUST** have Repository and Project handle same-owner navigation and cross-repository inclusion jointly under the [Project Navigation and Inclusion Contract](project/CONTEXT.md#專案與來源資源).
- **MUST** keep source number ownership scope when locating resources across domains.
- **MUST** commit draft conversion with Project management eligibility and Repository's own Issue creation eligibility. Write source and Item in the same transaction; determine retries by original Item. [Contracts and Acceptance](project/ports.md)
- **MUST** ensure the ProjectItem can still identify the same resource through stable references after Repository rename or transfer.

<a id="repository-協作收件匣"></a>

### Repository Collaboration Inbox

Repository publishes named collaboration occurrences for Issues, Pull Requests, and Discussions. The Repository inbox uses consumer Ports to obtain event-time participant candidates and current read rights, deciding receiving effects such as mentions, participation, subscriptions, Watch, and reviews. Source writes and pending deliveries commit together; each page's consumption effects and cursor commit together. [Collaboration Use Cases](repository/application/event-handlers/inbox/receive-collaboration.ts)

- **MUST** have Repository provide IssueEdited source facts; Repository inbox uses named source reads to check recipient eligibility and update personal Threads under its own mention policies. Source facts contain no historical content and grant no read permission. [Mention Use Cases](repository/application/event-handlers/inbox/receive-issue-mention.ts)

- **MUST** provide Repository `IssueClosed` events in Published Language. [Group Notification Use Cases](repository/application/event-handlers/delivery/line-group-issue-closed.ts) are independent of personal inboxes and determine eligibility using Repository public and archive states, Account bindings, capability windows, and presence. Bootstrap [Registers Subscriptions](../bootstrap/events/repository-event-bus.server.ts), while LINE Adapter handles transport and retries.

<a id="repository--資源查詢"></a>

### Repository × Resource Queries

Repository provides lists by Owner and minimal search summaries obtained through direct authorization. Resource queries preserve source scope and read rights when merging results. Candidate persistent indexing follows [Global Resource Specification](../../docs/design/collaboration/global-resource-views.md).

<a id="project--account-個人提醒"></a>

### Project × Account Personal Reminders

- **Current collaboration.** [Source Deadline Reminders](iam/ports.md) synchronously read Project date fields when checking subscriptions; [Account](iam/model.md) determines UTC deadlines. Marking as read only changes notification receipts.

- **Candidate collaboration.** Project activity events are not wired; if activated and notification contains referenced item content, check source read rights under IAM decisions.

<a id="project--資源查詢"></a>

### Project × Resource Queries

- **MUST** apply Project and source resource visibility separately when search covers Projects or their items.
- **MUST NOT** display source summaries the user cannot read merely because they can find a Project.

<a id="開發範例"></a>

## Development Examples

| Requirement                                | Placement                                                                              |
| ------------------------------------------ | -------------------------------------------------------------------------------------- |
| Valid Issue closure and source events      | Repository Domain / Application                                                        |
| Project includes source Issue              | Project Application; validate under source contract                                    |
| Owner and role eligibility                 | IAM Account facts, Access policies, and source transactions                            |
| LINE group binding and collection policies | Account binding, Content collection policies; platform protocols remain Infrastructure |
| IssueClosed notification                   | Repository Event Handler; Repository public events                                     |
| Search result authorization                | Repository and Project independently decide under source rules and IAM eligibility     |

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
