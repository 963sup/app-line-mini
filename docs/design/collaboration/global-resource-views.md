<a id="全域資源檢視計畫書"></a>

# Global resource views plan

**Status** · Section 1 records current global entry points. Subsequent indexes and projections activate upon acceptance of each phase.

<a id="1-架構"></a>

## 1. Architecture

Users query repositories, projects, Issues and Discussions they may access through one entry point. Source Contexts maintain resources in place; Bootstrap composes query results. Repository inbox manages recipients and notification state; organization insights show counts of repositories and projects visible to the viewer.

| Component                            | Current state                                                                                                         | Ultimate responsibility                                                                                                                 |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Account, IAM                         | Provide accounts, members and authorization assessment                                                                | Supply trusted identity, active Owner and authorization facts; sources deliver data under their own read rules                          |
| Repository, Project                  | Provide source lists and resource operations; read Issue and Discussion within Repository scope                       | Own resource lifecycles, official links, public read contracts and committed events                                                     |
| Account directory and source queries | Repository supplies public summaries for `/explore`; Bootstrap composes source queries for `/search` and global lists | Account supplies candidate scope; Repository and Project authorize independently; App sorts. Full-text index requires phased acceptance |
| Repository inbox                     | Existing personal inbox, assignment notifications and Repository subscriptions                                        | Handle source events, recipients, notification threads and personal states; deliver authorized details and counts                       |
| Organization insights                | Organization page and Dashboard share existing queries                                                                | Count distinct IDs in each list only after both are available; no separate statistics persistence                                       |
| App                                  | Existing Mini App, Explore, Search, Dashboard and Notifications entries                                               | Compose capabilities; use TanStack Query for remote queries and TanStack DB for local collections with real-time needs                  |

[Public browsing, search and global lists](../../../src/contexts/README.md#從既有-operation-id-找來源) reuse `explore.resources.*`. Search and lists compose sources in one RPC; Repository adds directly authorized repositories. Title matching shares [Core function](../../../src/core/query/query-title.core.ts), retaining the first 50 matches per type. App owns best-match and name sorting.

Firestore stores source facts. Global lists initially compose bounded source queries server-side; evaluate rebuildable read projections after measurement. Validate planned full-text search with Typesense first; adoption of Elasticsearch depends on analyzer, query and operational requirements. [Architecture matrix](../../development/architecture.md)

<a id="全域入口"></a>

### Global entry points

| Entry             | Path and default behavior                                                                     | Source and operation                                                                                                                                                                       |
| ----------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Application Entry | `/` decides destination after LINE and Session initialization                                 | Retain existing search parameters and fragment; create no business data                                                                                                                    |
| Home              | `/home` personal work center; shared timeline to right (after main content on narrow screens) | Open Issues assigned to me and first page of incomplete personal tasks; personal data unaffected by Owner selection                                                                        |
| Dashboard         | `/dashboard` personal status and current organization insights                                | Authorized open assigned Issue count (lower bound if incomplete), unread notification count, visible Repository/Project counts for selected Organization                                   |
| Explore           | `/explore` browses publicly published repositories page by page                               | Repository reveals summaries under current public settings; continue by stable ID                                                                                                          |
| Search            | `/search` initially awaits input with query saved in URL                                      | Match names of readable accounts, organizations, repositories and projects; filter by type and sort by name                                                                                |
| Notifications     | `/notifications` defaults to Inbox                                                            | Handle notifications, invitations and reviews; unread, saved, done, subscription management and notification settings                                                                      |
| Feed              | `/feed` source-published announcements; shared timeline to right                              | Reuse current Owner and Repository announcement filters and pagination; timeline is readable confirmed conversation items for self, not fabricated announcement or development commit data |
| All Issues        | `/browse/issues`                                                                              | Filter status and assigned-to-me; open source Issue                                                                                                                                        |
| All Repositories  | `/browse/repositories`                                                                        | Open source Repository                                                                                                                                                                     |
| All Projects      | `/browse/projects`                                                                            | Open by source Owner and project number                                                                                                                                                    |
| All Discussions   | `/browse/discussions`                                                                         | Filter status; open by source Repository and discussion number                                                                                                                             |

`workspace` is an existing URL search parameter for Account Selection, not a domain entity. Preserve this public contract, existing Firestore access signals and Session Storage identity; no data migration. Entry rewrites URL only after login; SDK handles LIFF's primary redirect.

The four resource lists default to all listable accounts, listing by signed-in user's resource relationships and continuing in fixed order of Owner, Repository and source ID. Reauthorize source reads on each page and disclose temporarily unavailable sources and continuable scope. LINE Rich Menu retains existing URLs for the four lists.

Global header offers breadcrumb navigation, Search, Create, notifications and account menu. Desktop sidebar collapses; mobile uses drawer. Top-right search or Ctrl/⌘+K opens quick search dialog on current page, maintaining header position on initial load and reusing Explore queries. Navigate only on explicit result selection; advanced search retains /search and deep links. Shortcut on full search page refocuses input. Top-right account menu opens own status dialog directly without Profile; old status parameter remains compatible. Sidebar does not duplicate search and notifications; Home and Dashboard remain separate. Home is followed by All Issues, All Repositories, All Projects and All Discussions, in order. Dashboard is followed by Explore and Feed. Create opens existing creation form for current Owner; source use case determines eligibility. Pages use the same login boundary and identity-isolated Query Client.

Product references include personal work entry points, notification inbox, public discovery and Primer breadcrumb/action list. [GitHub personal dashboard](https://github.com/dashboard) · [GitHub notifications](https://docs.github.com/en/subscriptions-and-notifications/concepts/about-notifications) · [GitHub Explore](https://github.com/explore) · [Primer Breadcrumbs](https://primer.style/product/components/breadcrumbs/) · [Primer ActionList](https://primer.style/product/components/action-list/)

<a id="2-靜態依賴"></a>

## 2. Static dependencies

The diagram shows main direct imports for global lists only; arrows point to imported modules. See [overall dependency graph](../../development/architecture.md#整體依賴圖) for repository-wide rules and [Section 7](#7-執行流程) for execution order.

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Feature["Account Feature · useGlobalResourcePage"] --> RPC["Server Function · list-global-resources"]
    Feature --> Client["Account · client"]
    RPC --> Contract["Account · Operation contract"]
    RPC --> Entry["Bootstrap · account/index.server"]
    Entry --> Actor["listGlobalResourcesForActor"]
    Actor --> Directory["Bootstrap · directory-page"]
    Actor --> Providers["Connect Account, Project and Repository"]
    Directory --> Account["Account · listDirectoryPage"]
    Directory --> Project["Project · scanProjects"]
    Directory --> Repository["Repository · scanRepositoryResources"]
```

[Query wiring](../../../src/bootstrap/operations/account/all/account-list-global-resources.server.ts) verifies viewer and injects source read capabilities. [Pagination wiring](../../../src/bootstrap/operations/account/all/account-directory-page.server.ts) selects source scanners by resource type and supplies them through public application contracts to Account directory pagination. Full-text index is planned later.

Cross-context query wiring resides in `bootstrap/operations`, event subscriptions in `bootstrap/events`, cross-context dependency providers in `bootstrap/dependencies`. Source persistence follows architecture matrix in corresponding Context Adapter; external SDK wrappers in `infrastructure/integrations/<platform>`. UI depends on public client contracts; private indexes and Admin SDK remain server-side.

<a id="3-跨邊界依賴矩陣"></a>

## 3. Cross-boundary dependency matrix

| Consumer → Provider                                                    | Public contract or Port                                                                                       | Authorization and consistency                                                                                                            |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Bootstrap → Account                                                    | Obtain viewer membership scope and public account summaries                                                   | Owner scope selects candidate sources; resource fields follow source read permissions                                                    |
| Bootstrap → Repository                                                 | Paged summaries of readable repositories, Issues and Discussions                                              | Source distinguishes container summary and content read permission; supports direct grants                                               |
| Bootstrap → Project                                                    | Paged summaries of readable Projects                                                                          | Project decides readable scope; referenced Issue in project item still follows source read permission                                    |
| Source use case → IAM and authorization source                         | Existing identity, active Owner, roster and resource role assessment                                          | Use actual viewer and current source generation; authorization and business policies decided by existing owners                          |
| Repository source event → collaboration inbox, group delivery          | [Collaboration notification and group delivery](../../../src/contexts/collaboration/repository/ports.md#協作通知與群組派送) | Inbox provides details and counts under current read permission; group delivery separately checks repository state, binding and presence |
| Bootstrap → Search Adapter (planned)                                   | Query candidates and obtain ranking and selection information                                                 | Confirm source permission, version and fields before disclosure; search index may lag                                                    |
| Organization insights → Repository, Project                            | Reuse each authorized source list                                                                             | No counts if either source missing; failures retryable                                                                                   |
| Dashboard → Account directory, Repository inbox, organization insights | Public client queries                                                                                         | Each block independently tracks loading, authorization, failures and completeness                                                        |

<a id="4-約束"></a>

## 4. Constraints

- **Identity** · Source public contracts define stable identity and navigation targets. Global matches carry source references and exposable summaries. Repository transfer retains stable source repository ID; Issues and Discussions navigated by repository number deduplicate by source reference. See [Core contract ownership](../../../src/core/README.md#全域資源契約所有權) for admission of shared shapes and ownership of ResourceRef, ActorRef, Authorization, Query, Pagination, Event and Projection. See [Resource Relationship](../../../src/contexts/domain-map.md#resource-relationship) for cross-context relationship queries, endpoint authority and authorization differences.
- **List contract** · Inputs include kind, scope, supported filters, ordering and opaque cursor. Outputs include bounded summaries, next cursor and coverage state. Order includes stable identity tie-breaker. Cursor binds viewer, query conditions and source progress; reauthorize on each page. Handle data changes according to source pagination semantics; use cases requiring consistent snapshots must prove support separately.
- **Disclosure scope** · Current read permissions apply to details, search suggestions, highlights, facets, totals and metrics. Omit total counts and facets when complete authorized selection cannot be established. Disclose coverage for incomplete pagination. Use cases perform source authorization in Admin SDK paths. [Firestore queries and security rules](https://firebase.google.com/docs/firestore/security/rules-query)
- **Caching and increments** · TanStack Query isolates cache by signed-in viewer and query scope. Remove affected data and requery on identity switch, authorization invalidation signal or failed revalidation. Local real-time collections can reuse Firestore adapter. Locked TanStack DB uses d2ts-derived incremental maintenance through `@tanstack/db-ivm`. Live Query computes only received data; aggregates of loaded pages represent only that window. [Lockfile](../../../pnpm-lock.yaml) (search `@tanstack/db@` under `snapshots` and inspect `dependencies`) · [Existing Adapter](../../../src/infrastructure/integrations/firebase/client/firestore/firebase-collection.browser.ts) · [TanStack IVM](https://github.com/tanstack/db/blob/main/packages/db-ivm/README.md)

<a id="投影與可靠投遞"></a>

### Projections and reliable delivery

[Repository Event Bus](../../../src/contexts/collaboration/repository/CONTEXT.md#repository-event-bus) jointly commits source events and pending delivery work for each subscriber. Consumer effects and cursor advancement commit together per page; remove work only on final page. Failed work remains for retry; a round with zero failures may still have pages pending. Issue closure [internal Actions subscriptions](../../../src/contexts/collaboration/repository/domain/actions/README.md#內部訂閱觀測) record delivery errors in a separate transaction, possibly missing records if observation fails. For new projection consumers, verify the following with Phase C. [Existing Repository event bus](../../../src/infrastructure/messaging/event-bus/repository/event-bus-repository-event-bus.server.ts)

| Boundary                       | Activation specification                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Publication and acknowledgment | Reuse delivery for actually published events. If source lacks required facts, first extend source public contract or establish a baseline with bounded source snapshot. External writes occur outside retryable transaction callbacks; acknowledge completion only on verifiable result. Crash between external write and acknowledgment uses same idempotency key to retry or reconcile.                                  |
| Idempotency and ordering       | Identify processing by source reference, consumer, projection generation and event ID. Prevent stale overwrite using monotonic source version. Search upsert/delete atomically compares versions or uses one sequential writer. Retain tombstones until old events and rebuild overlap have passed.                                                                                                                        |
| Retries and failures           | Reuse existing work schedule and bounded round-robin. External consumers define timeout, backoff, max batch/concurrency, retryable and manually handled failures. Store event/consumer IDs, attempt count, last time, cause category and watermark for reconciliation and bounded redelivery. Retain repair records and gaps until confirmed; store no sensitive content.                                                  |
| Authorization invalidation     | Recheck search candidates and notification scope using current source permission and exposable fields. Revocation/deletion may block reads first and remove projection asynchronously. If index cannot establish current eligibility and complete selection, omit affected derived results or mark incomplete. Cache signals reuse Workspace access invalidation.                                                          |
| Rebuild and cutover            | Define source, field allowlist, initial watermark, replay range, retention and cleanup per generation. Obtain provably covered baseline snapshot, replay to cutover watermark, reconcile ID, version, deletion and revocation samples before switching. On failure retain accepted read path; after cutover remove old generation within approved retention. Without reliable cursor or closable gaps retain current path. |

<a id="5-ui-組合"></a>

## 5. UI composition

| View               | Presentation and interaction                                                                                                                | Composition location                                                                                                                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| All Resources      | All Repositories, All Projects, All Issues, All Discussions. Type, scope, filter and sort in URL; select row to open official source route  | Workspace navigation and pages, reuse account directory queries and source summary links                                                                                                                  |
| Search             | Reuse `/search` input and type filter; display authorized highlights and facets with complete metric scope after full-text index activation | `app/widgets/resource-search`                                                                                                                                                                             |
| Notifications      | Reuse details, read, saved, done, counts and source navigation                                                                              | `app/features/repository/inbox` for notification page and Dashboard                                                                                                                                       |
| Dashboard          | Personal open assigned Issues and unread counts; selected organization's visible repository and project counts                              | `app/pages/global` composes cross-context widgets and reuses source queries                                                                                                                               |
| To-do and calendar | Home personal to-dos link to `/tasks`; LINE menu schedule links to `/calendar` with Repository-scoped deep links                            | Project owns tasks and plan dates. Resource.Intangible owns confirmed conversation dates and reminders. Repository owns milestone deadlines. Read or change each through its authorized source operation. |

Home and Feed read the same [Resource.Intangible confirmed items](../../../src/contexts/operations/resource/model.md#已確認的日期與提醒). Recheck visibility on each read. When a source becomes unavailable, neither surface may retain its old text or expose it through a count. An independently adopted Project task follows its own authorization and lifecycle. Home to-do previews only first source page; do not declare all complete when further pages exist. Dashboard reads neither personal to-do nor timeline. Do not build placeholders or fake data for AI assistant or recent usage without trustworthy sources.

Lists distinguish loading, complete empty, partial results and query failure. Dashboard blocks retry independently. Saved Table views within Project follow item and field contracts. [Project views](../../../src/app/features/project/views/README.md)

<a id="6-驗收矩陣"></a>

## 6. Acceptance matrix

| Phase | Case                                                                                             | Observable result at official entry point                                                                                                                        | Verification layer                    |
| ----- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| A     | Two organizations, identical names across Owners, direct grants, summary-only permission         | Global Repository and Project lists deduplicate correctly, source links valid, only allowed fields for summary permission                                        | Use case, Firestore Emulator, browser |
| A     | Equal sort values, pagination, source failure, cursor reuse across queries                       | No missing or duplicate rows with fixed data; partial failure discloses coverage; incompatible cursor rejected                                                   | Contract, integration                 |
| B     | Cross-repository Issue/Discussion, switch identity after saving, revoke before applying view     | Original resources resolvable across repositories; accounts save conditions separately; results reflect current read permission on apply                         | Integration, browser                  |
| B     | Two recipients for one event, redelivery, reverse order, pre-delivery revocation                 | Notifications independent by recipient; redelivery and old events retain correct state; details, counts and delivery obey current authorization after revocation | Use case, Emulator                    |
| B     | Read-state revalidation, logout or identity switch                                               | Lists, inbox and Dashboard remove corresponding caches; blocks show states independently                                                                         | Browser                               |
| C     | Mixed Traditional Chinese and English, spelling variants and stale indexed data after revocation | Relevance matches acceptance corpus; stale content cannot be exposed through hits, summaries, highlights, suggestions or counts                                  | Search integration, browser           |
| C     | Creation, update, deletion event redelivery or reverse order                                     | Index converges to latest version; old events cannot revive deleted data                                                                                         | Adapter integration                   |

Run affected checks via existing repository acceptance entry points, recording version, case, environment and outcome. Phases A/B measure page latency, Firestore reads and candidate scan volume; Phase C adds index watermarks and revocation cases. Finalize performance and freshness thresholds from acceptance environment baseline. [Project acceptance entry points](../../development/workflow/pnpm.md#驗收入口)

Current A/B global lists use fixed traversal by source ID, listing by source type and current signed-in user's resource relationships. Home personal work list and Dashboard personal counts share assignment filters and query. Deliver up to 20 rows per page and advance at most eight source-page reads. Repository selects native index branches by current account roster; each branch obtains bounded candidates with same cursor, then authorizes, deduplicates and sorts in one transaction. Count per-page source call budget separately from Firestore document budget. Cross-Owner Membership and direct-grant discovery still read all matching candidates; Repository inbox also scans across candidate pages to verify disclosable notifications. [Global query use case](../../../src/contexts/governance/application/iam-list-directory-page.query.ts) · [Repository source reads](../../../src/bootstrap/dependencies/repository/firestore/repository-main.server.ts)

<a id="ab-讀取成本與上線驗收"></a>

### A/B read costs and production acceptance

Fix synthetic data distribution covering multiple Owners, sparse Team/direct grants, summary permission, revocation and empty sets. Use the same data, viewer and page size for both runs.

1. Start a fresh browser session. Open the global list, navigate to Dashboard and capture source calls and returned IDs. Repeat three times per variant with cold caches.
2. Include a viewer who can read a container summary but cannot open its contents. Verify that restricted details never appear in rows, counts or search results.
3. Remove the viewer’s direct grant between pages. Repeat the read and check the page, continuation and empty state against the remaining effective grants. A revoked grant must not erase independent access.
4. Compare visible IDs and authorization outcomes before comparing performance. The archived baseline and browser runners are no longer available. Preserve the fixture and measurements with the verification report.

Measure SDK-delivered query/point-read documents, source calls, amplification, P50/P95, cold shell, RPC and rendering; express zero-row cases by absolute reads. Emulator cannot establish billed reads, index scans or server retries; production Query Explain and monitoring verify separately. Repository uses directReaders, directRoles and teamReads native indexes to narrow candidates, retaining legacy Team format and current-generation authorization. Prove read volume and actual bottleneck before considering projections; Git retains historical metrics and fixes.

| Production gate            | Acceptance method                                                                                                                                                                                                                                                                                                                                                                                                          |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authorization and coverage | Compare complete expected sets for each authorization distribution; no duplicates/omissions across pages; reject cross-query cursors; zero unauthorized rows, counts or source links after revocation.                                                                                                                                                                                                                     |
| Reproducible document cost | In fixed synthetic data, sparse Repository queries at most 12 documents and corresponding Saved View at most 40. Retain checks for max 20 rows and eight source-page calls. Verify cloud index scanning, billed reads and amplification by data distribution and read quota.                                                                                                                                               |
| Cloud P95 and browser      | Proposed thresholds: single data query P95 ≤ 750 ms; Dashboard navigation to unread data available P95 ≤ 5 seconds cold and ≤ 2 seconds warm. Verify with production indexes and traffic distribution in isolated staging, fixed version and at least 30 samples per cold, warm and revocation scenario; additionally complete 20 end-to-end navigations with zero retries and record shell, RPC and rendering separately. |
| Cache and release          | Validate reread or coalescing benefits using actual RPC counts on warm returns; clear old read results on revocation or logout. Three native Repository indexes must be built in target environment and verified with actual Query Explain index plans and scans before enabling.                                                                                                                                          |

**Release conditions** · Production cloud acceptance requires evidence of authorized staging, acceptance identities and candidate release version. If any is missing, remain **Blocked**.

<a id="通知共用讀取"></a>

### Shared notification reads

Repository now verifies current permission for candidate Repository locations in each source verification transaction, then reads potentially returnable Issues and compares each actual Repository. Cached or historical Thread Repository IDs only narrow scope. Query and state changes use the same source verification. First page uses existing cursor to distinguish exact unread count from lower bound, preserving Thread snapshot and current source eligibility semantics. Inbox continuation cursor identifies normalized viewer, Repository, View, unread condition, search term and order. Reject incompatible cursors and cursors on overview queries. Old cursors missing scope identity cannot continue; reread first page. Scope identity is neither a signature nor authorization; each page verifies current source eligibility. Each detail read scans at most eight batches of 41 Thread candidates and returns at most 40 matching rows. Authorized nonmatching candidates may advance cursor; an empty result with continuation does not imply traversal complete. Cursor includes only authorized notification positions, never revoked rows. If budget is exhausted without a safe position, report read failure; data beyond long stretches of unauthorized candidates is not guaranteed reachable within this limit.

Inbox and Dashboard share TanStack Query options, normalized filters and viewer key. Cache identity follows effective query semantics of source input validation and cursor scope: leading/trailing whitespace and case are equivalent for search, subscription details ignore unread flag, overviews ignore detail filters. Preserve viewer, overview kind and full cursor position; invalid input cannot share valid results. Cache identity is not RPC input; preserve valid original search term to avoid Unicode lowercase expansion exceeding input length. Send one in-flight query per key; revocation signal clears data for that identity. With no observers, follow Workspace cache disposal policy and reauthorize on reentry. Reuse server queries. Before evaluating incremental TanStack DB processing, confirm source collections can be retained safely and measure costs before and after delivery.

Fixed baseline normal read budget ≤ 135 documents; after revocation ≤ 115. Verify unread rows, continuation, query coalescing, revocation cache clearing and recipient isolation. Remeasure latency for current data distribution and environment. [Read baseline (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/global-resource-baseline.test.ts) · [Cache tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/workspace-query-scopes.test.ts) · [Notification integration acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/notification-inbox.test.ts)

<a id="正式雲端驗收解鎖程序"></a>

### Production cloud acceptance unlock procedure

1. Confirm isolated staging project ID, Firestore database ID and region, deployment URL, version and test accounts. Use approved seed identity to create synthetic data and simulate authorization and revocation. Application runtime uses existing minimum deployment privileges; acceptance read identity can inspect seeded data and run Query Explain.
2. Deployment identity with index management permissions applies index inventory. Record READY state of composite indexes needed for Repository and notificationThreads; inspect actual requests on deployed version to confirm Admin SDK database. [Index inventory](../../../src/infrastructure/integrations/firebase/deployment/firestore/firestore.indexes.json)
3. Run `explain({ analyze: true })` with representative queries and pagination cursors, retaining indexes used, `index_entries_scanned`, `documents_scanned`, `readOperations` and billing details. Read-only acceptance identity must have IAM permissions for actual queries. To check entire request reads, separately use monitoring read identity for Firestore read metrics during isolated window, recording request volume, empty queries and point reads. Separate single-query Explain stats from entire RPC cost. [Firestore Query Explain](https://cloud.google.com/firestore/docs/query-explain)
4. Measure at least 30 each cold starts, warm returns and rereads after revocation using deployed version and same-region test client. Record P50/P95, RPC count and authorization outcomes. Apply prior latency thresholds and 20 zero-retry navigations, comparing notification read budget on the same data. Remain **Blocked** if indexes or any gate lack evidence.

Staging seed identity needs synthetic-data write permission; deployment identity needs index management permission (e.g. `roles/datastore.indexAdmin`) and existing release privileges. Check Explain user's `datastore.entities.get`, `datastore.entities.list` and other query permissions, and monitoring reader's `monitoring.timeSeries.list` beforehand. Grant these permissions only to approved staging identities.

<a id="機械化約束與啟用門檻"></a>

### Mechanical constraints and activation gates

| Invariant                                                             | Existing entry points and coverage                                                                                                                                                                                                            |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Core is technology-neutral; Context dependencies are public and named | Check resolved dependencies with `pnpm check:dependencies`. Review named mappings and exercise rejected imports separately. Verify shared semantics and purity through contract review and pure tests separately.                             |
| Source data and projections have distinct owners                      | Architecture checks match Firestore collection inventory to Adapter paths. Phase C Adapter integration verifies external writes affect projections only and source events or public reads can reconstruct equivalent results.                 |
| Global queries authorize current viewer                               | A/B official server function, Emulator and browser cases verify rows, counts, cursors and cache for same resource across member, summary-reader and revoked scenarios. Phase C also verifies hits, facets and summaries in stale projections. |
| External projections recover and do not authorize                     | Phase C injects redelivery, reverse order, deletion, crashes and interleaved rebuild into existing Adapter integration suite, verifying projections, pending records, watermarks and original state.                                          |

Current AST checks provide structural evidence. Official A–C behavior cases accompany corresponding implementation and become activation criteria for that phase.

<a id="7-執行流程"></a>

## 7. Execution flow

<a id="請求與事件"></a>

### Requests and events

<a id="diagram-02"></a>

```mermaid
flowchart TD
    UI["UI query"] --> Session["Server Function reads the Actor from the session"] --> Bootstrap["Bootstrap connects public source contracts"]
    Bootstrap --> Account["Account selects readable candidates in source order"] --> Merge["Merge summaries, cursor and coverage within the query budget"]
    Merge -->|Open details| Detail["Revalidate against the authoritative source"]
    Repo["Repository commits source event and pending delivery record together"] --> Inbox["Update inbox thread by recipient contract"]
    Index["Approved source changes update index projection"] -.-> Search["Search candidates and rankings"]
    Search --> Verify["Source rechecks read access and filters visible fields"] --> Result["Return result"]
    Result -->|Complete authorized set confirmed| Facets["Provide facets"]
```

Notification page also composes [Account personal reminders and announcement read state](../../../src/contexts/governance/iam/ports.md#個人提醒). LINE group notifications decide and deliver independently.

### Phase 0 — Core Foundation

Server composition entry shares Principal and comparison against required or optional request subject. ResourceScope and Repository label targets share ResourceRef. Repository public events and Repository inbox version handling use Core event protocol; inbox uses Core cursor input and continuation semantics. HTTP/RPC selects Operation output Schema based on validated request. Repository subscriptions derive from union of source events with existing transactions and delivery. [Shared contracts and usage scope](../../../src/core/README.md#公開入口)

Global lists and inbox share Core pagination continuation contract. Account directory coverage describes current source traversal, budget and partial failures, owned by Account directory named query. Phase C verifies generation, watermark and replay needs via search projection Port.

<a id="交付順序與啟用條件"></a>

### Delivery order and activation conditions

| Phase                      | Delivery order                                                                                                                                   | Activation conditions                                                                                                                             |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 · Core Foundation        | Migrate shared identity, resource references, request binding, cursor and event versions to Core                                                 | Pass architecture, type, contract and existing authorization/event acceptance                                                                     |
| A · Global list foundation | Define resource references and shared pagination contract → wire source authorization → release All Repositories and All Projects                | Evidence for authorization, pagination and read costs                                                                                             |
| B · Collaboration views    | Bounded cross-repository reads at source → add All Issues and All Discussions → wire Repository inbox and Dashboard                              | Cross-repository reads respect read budget; revocation cases cover lists, notifications and Dashboard                                             |
| C · Full-text search       | Select engine with acceptance corpus → create projections and version handling → integrate resource search → enable verified search capabilities | Observable benefits over existing search; verified index lag, revocation, redelivery and service failures. Existing title search remains fallback |

Check technical behavior against public docs found via Context7 and repository-pinned versions. [TanStack Query Collection](https://github.com/tanstack/db/blob/main/docs/collections/query-collection.md) · [Typesense search API](https://typesense.org/docs/30.2/api/search.html)
