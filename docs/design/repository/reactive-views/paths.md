<a id="repository-響應式視圖的路徑與責任"></a>

# Repository reactive view paths and responsibilities

[Current architecture · Reads, cache and rereads](../../../development/architecture.md#讀取快取與重讀)

**Implementation and design constraints** [Design](README.md) · [Axioms and acceptance](laws.md)

Code paths define responsibilities, URLs locate resources, query keys isolate read results, and storage locations follow source contracts.

<a id="目前實作"></a>

## Current implementation

The [public entry point](../../../../src/interfaces/app/features/repository/repository-public.entry.ts) `useRepository()` provides named source keys, View names, single and paginated observation, command execution and precise refresh. Reads use `useView` or `usePagedView`; writes register named intents with `useCommand`, disabling automatic TanStack Mutation retries and offline queuing. Issue `execute` also matches the target and rereads the source after completion. [Scope](../../../../src/interfaces/app/features/repository/repository-provider.view.tsx) is established in the authorized Repository shell. Global directory, personal contributions and activity carry identity through their own named reads.

- Actual routes retain `/repositories/$ownerId/$repositoryId`. Insights retain `/pulse` and `/insights`; timelines are at `/issues/$issueNumber`; announcement activity is assembled by the global Feed. Shareable filters go in URLs; identity credentials, permissions, cache versions and transient intents stay outside.
- Source keys retain typed operation prefixes and normalized parameters. Repository scope adds subject, Owner, repository, role, management eligibility and server-issued generation identity. The source distinguishes eligibility by account version, ownership generation, access version and role. Hashing only isolates caches; server revalidates each request.

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A["Valid reader mounts directory query"] --> B{"Valid data and another authorized reader?"}
    B -->|Yes| C["Share query state for same scope"]
    B -->|No| R["Start or share directory read"]
    R -->|Failure| H["Hide cached data and management eligibility"]
    R -->|Success| C
    C -->|Background read failure| H
    C -->|Repository shell reaches 15 minutes since last successful authorization| U["Unmount protected content and uncommitted drafts; await revalidation"]
    U -->|User reconfirms| R
```

Personal and organization views share the [sidebar](../../../../src/interfaces/app/features/repository/repository/repository-sidebar-repositories.view.tsx) and directory reads. Under [read policy](../../../../src/interfaces/app/query/query-policy.model.ts), disabled readers do not count as valid. The 15 minutes is a browser display limit unrelated to immediate revocation or credential expiry; the timer issues no reads.

Stop starting reads once the last valid reader leaves. Obtain remote changes on refocus, reconnect, reentry or manual refresh. Account revocation follows a separate IAM channel.

[Key-based refresh](../../../../src/interfaces/app/query/query-refresh.model.ts) targets Query objects matched at that time. Coalesce objects within a batch; later batches can cancel older reads. When cache for the same key is replaced, the old batch must not invalidate the new object. Concurrency and replacement cases

<a id="diagram-02"></a>

```mermaid
sequenceDiagram
    participant F as Feature or Workflow
    participant Q as Refresh scheduler
    participant C as Query cache
    F->>Q: Specify exact keys or prefixes
    Q->>C: Expand matching Queries
    loop Each matching object
        alt Already scheduled but not dispatched
            Q->>Q: Wait for existing work without duplicate dispatch
        else New batch
            Q->>Q: Stop merging at dispatch so a new batch can start
            opt Original object still has an unfinished read
                Q->>C: Cancel and wait for restoration
            end
            Q->>C: Invalidate only original objects still in cache
        end
    end
```

No new change documents, server waiting endpoints or polling. Rules deny access to retired signal documents; data is not purged. Firestore resources remain owned by source Contexts; Adapter is at `src/contexts/collaboration/adapters/outbound/persistence/repository/firestore/`.

| Result                                                                           | Authorized sources and coverage                                                                                                                                                                                                                                                                                                                                   | Reread and invalidation                                                                                                                                                                                                                                                            |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pulse, Community, Traffic, Dependency, Actions                                   | [Pulse](../../../../src/interfaces/app/features/repository/pulse/repository-pulse.view.tsx) 7 or 30 days and source periods and truncation flags for each [named insight](../../../../src/interfaces/app/features/repository/insights/repository-source-insights.view.tsx)                                                                                                                                   | Update impacted metrics and periods; commit graphs and Forks reuse shared version source                                                                                                                                                                                           |
| Issue lists and work timeline                                                    | [Issue](../../../../src/interfaces/app/features/repository/sources/repository-issue-requests.model.ts) reads by list or repository number; only details read comments and recorded transitions. [Timeline](../../../../src/interfaces/app/features/repository/views/repository-issue-timeline.model.ts) orders by time, type and identity, places missing time last and rejects conflicting content for the same identity | Comments update only list and item details; relationship changes affect source and target repositories                                                                                                                                                                             |
| Check-in, activity and participation                                             | [Activity](../../../../src/interfaces/app/features/repository/sources/repository-activity-list-query.model.ts) distinguishes member, half-open interval and session; lists cap at 50; calendar reads separately from source                                                                                                                                                                   | Check-in or checkout refreshes repository; participation read only when calendar expands                                                                                                                                                                                           |
| Announcement activity, discussions, inbox                                        | Read by viewer, source, filter, version or cursor. Announcements preserve server order and deduplicate across pages by ID                                                                                                                                                                                                                                         | Handle impact scopes of publication, revision, withdrawal, read and subscription                                                                                                                                                                                                   |
| Stars and repository directory                                                   | [Query keys](../../../../src/interfaces/app/features/repository/repository-query-keys.model.ts) group by viewer and distinguish repository summary, personal stars, popular repositories, directory rows and private lists. Query kind and resource identity occupy distinct fields                                                                                                           | Refresh by viewer after star changes. Even repository IDs `popular` or `rows` cannot make a summary read directory results. See isolation tests |
| Directory, Explore, contributions, labels, milestones, templates, Wiki, settings | Named directory and authorized queries for each capability. Rules protect personal templates; one server read                                                                                                                                                                                                                                                     | Update using operation source keys; cross-repository projections require reauthorization                                                                                                                                                                                           |

[Complete read limits](../../../../src/infrastructure/persistence/firestore/firestore-read-complete-view.server.ts) apply to sources that require complete data without pagination. Issue, relationship, evidence, comment, each event source, discussion and reaction subqueries default to 500 per read. Personal templates cap at 500; Pulse, participation and annual contributions each at 5,000. Read one extra to detect overflow; report read failure above limit and never calculate totals from truncated data. Calibrate engineering limits with actual traffic. Cursor-based lists retain on-demand pagination. Inbox Repository counts, subscription counts and Watch overview use the same complete-read rule with 500 candidates per read and no partial counts or lists above limit; extract candidates and source authorization within the same read transaction.

Use TanStack Query to share authorized results. Issue timeline is a pure projection of one detail result with no separate writable Collection. Use TanStack DB only when cross-view interaction requires complete local working sets. Cross-scope Project boards remain governed by Project read contracts.

<a id="1-程式路徑"></a>

## 1. Code paths

Paths are relative to repository root. Create only files with real consumers. Angle brackets denote named capabilities.

| Location                                                  | Sole responsibility                                                                                                                   |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `src/interfaces/app/features/repository/repository-public.entry.ts`                    | Sole public resource entry point; exposes useRepository and required types. Pages must not deep-import internal data implementations. |
| `src/interfaces/app/features/repository/repository-scope.model.ts`         | Resolve authorization scope, Repository ID and eligibility generation. Do not decide business read permission independently.          |
| `src/interfaces/app/features/repository/repository-provider.view.tsx`     | Bind scope, query client and disposal timing.                                                                                         |
| `src/interfaces/app/features/repository/sources/<source>.ts`         | Named reads, keys, coverage, limits and optional Collection integration, e.g. issues, events, members.                                |
| `src/interfaces/app/features/repository/views/<view>.ts`             | Declare parameters, sources, dependencies, derived result and View-specific invalidation scope.                                       |
| `src/interfaces/app/features/repository/commands/<intent>.ts`        | Declare inputs, intent identity, transient state, reconciliation and confirmed effects.                                               |
| `src/interfaces/app/query/query-refresh.model.ts`                                | Coalesce invalidation, cancellation and follow-up reads by scope. Do not centralize all business intents in one switch.               |
| `src/interfaces/app/pages/repository/<view>/`                        | Render states, charts, lists and navigation. Own no authoritative counts and do not fetch independently.                              |
| `src/interfaces/app/layouts/repository/repository-main.route.tsx`         | Resolve path and search parameters and mount scope. Prefetch obeys the same read permissions and source keys.                         |
| `src/contexts/collaboration/contracts/repository-*.api.ts`                      | Public contracts for named reads, commands and events.                                                                                |
| `src/contexts/collaboration/domain/repository-*.ts`                         | Domain semantics for state transitions, invariants, events and official metrics.                                                      |
| `src/contexts/collaboration/application/repository-*.{query,command}.ts` | Source authorization, named reads and transaction coordination.                                                                       |
| `src/contexts/collaboration/application/repository-*.out-port.ts`          | Source-defined external persistence and read requirements.                                                                            |
| `src/contexts/collaboration/adapters/outbound/persistence/repository/firestore/`    | Implement source Ports, serialization, indexes, pagination and atomic commits.                                                        |
| Shared technical integration (not enabled)                | Extract only when a second provable cross-resource reuse need exists. No business conditions or permission decisions.                 |

Domain does not import React, TanStack or Firebase. Browsers cross the trust boundary via named reads or commands. Pages do not obtain a Firestore client. View composition is not a generic database query API.

<a id="2-使用者網址"></a>

## 2. User URLs

See [current implementation](#目前實作) for public paths; check [route configuration](../../../../vite.config.ts) and [parent route](../../../../src/interfaces/app/layouts/repository/repository-main.route.tsx) before adding entries.

Locate item history from the item; locate cross-item activity from Repository. Validate filters before normalization. Invalid intervals, unknown views and out-of-limit parameters must not degrade into unfiltered repository-wide queries. Route identity cannot prove read permission.

<a id="3-邏輯識別與快取路徑"></a>

## 3. Logical identifiers and cache paths

The following is a conceptual model; actual keys follow [query key definitions](../../../../src/interfaces/app/features/repository/repository-query-keys.model.ts) and individual sources. Never concatenate structured keys with unescaped strings.

```text
scope     = [tenantId, actorId, eligibilityGeneration, repositoryId, ownershipGeneration]
sourceKey = ["repository", scope, sourceId, contractVersion, canonicalReadParams]
viewKey   = ["view", scope, viewId, definitionVersion, canonicalViewParams]
intentKey = [scope, commandId, intentId]
```

- **Source keys** represent equivalent data and coverage under the same authorization. Include server-side filters, ordering, query period and truncation limits if they change the response. Normalize explicit and omitted defaults to the same representation. Sort object keys; deduplicate and sort only unordered collection parameters.
- **View keys** represent equivalent derived demand. Check source versions and coverage independently for actual validity; do not generate new keys from refresh timestamps. A View key need not retain a separate result cache. Display color, expansion and scroll position do not belong in data keys.
- **Pagination** uses pageParam within the same infinite query. Cursor binds source scope, ordering and cutoff; restart the page chain on condition changes. Query modes cannot share incompatible result shapes.
- **Commands** separately validate target resource and content fingerprint. Reject identical intent with different content. When eligibility generation changes, have the source confirm the original intent before any retry; never auto-redeliver in a new scope.

**Sharing example.** Board and Progress may share a source key and project independently when both have the same complete issue scope. If Board only has the first page of work in progress, Progress needs a different named read to obtain the complete denominator. Different viewers must never share restricted cache entries even with identical URLs.

<a id="4-firestore-邏輯儲存路徑"></a>

## 4. Firestore logical storage paths

Check collections and documents against [persistence implementation](../../../../src/contexts/collaboration/adapters/outbound/persistence/repository/firestore). Issue owns current state and version; events record confirmed facts. When redelivery guarantees are required, the source checks scope, intent and content fingerprint. Rebuildable summaries and aggregates must first justify cost and record authorization partition, interval, time zone, coverage and cutoff.

Current source decides all permissions. Summary identity, path and hash have no authorization effect. Shared summaries may be used only when visible sets are identical and revalidation is possible. Determine permitted visible scope before choosing indexes and cursors for cross-item queries. Do not copy business facts for each View.

<a id="5-文件與變更位置"></a>

## 5. Documentation and change locations

Update design decisions in `docs/design/repository/reactive-views/README.md`, axioms and counterexamples in `docs/design/repository/reactive-views/laws.md`, and paths only in this table. Propose a visible result and counterexample before adding a View, then confirm existing definitions cannot be parameterized. New business rules return to the source contract owning the fact, not unilateral declarations in views.
