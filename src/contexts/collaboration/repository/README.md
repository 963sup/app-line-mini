<a id="repository-開發導覽"></a>

# Repository Development Guide

## Find a decision

Issue decisions, collaboration and announcement adoption. Start with the [mandate and exclusions](CONTEXT.md), resolve [terms](language.md), then locate the [decision and invariant](model.md) and [operation and rejection case](ports.md). Check the [collection register](firestore-collections.json) for storage stewardship. Use the examples below to locate implementation and verification entry points.

<a id="路徑責任總覽"></a>

## Directory responsibility overview

[Management and Removal](application/commands/repository/manage-repository.ts) · [Issue Coordination](application/commands/issue/manage-issue.ts) · [Scheduling](application/commands/actions/appointment.ts) · [Collaboration Events](application/event-handlers/inbox/receive-collaboration.ts) · [Private-message Revalidation](application/event-handlers/delivery/private-activity.ts)

Repository retains repository and collaboration facts, role assignments, and source results; Workforce decides workforce pairing, and Issue relationships are decided by Repository. Content owns announcements. [Channel](../../communication/channel/ports.md) owns conversations and confirmed items. Notification decides digest eligibility; Resource.Information maintains files and knowledge entries.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Repository · Repositories and collaboration"]
    Root --> N1["repository · Ownership and repositories"]
    Root --> N2["issue / issue-relation-graph / label / milestone / discussion / wiki · Work and collaboration"]
    Root --> N3["version-control · Branches, commits, tags, push, pull and fork"]
    Root --> N4["action / actions / activity / location / geofence · Operations and results"]
    Root --> N5["inbox / subscription / delivery · Notifications and watching"]
    Root --> N6["pulse / contribution / traffic · Statistics"]
    Root --> N7["Content · Announcement publication and withdrawal"]
    Root --> N8["Resource / IAM · Named source rules"]
```

[Current architecture · Domain module development baseline](../../../../docs/development/architecture.md#領域模組的開發基線)

Repository ownership → Repository work, collaboration, and activity; Repository work, collaboration, and activity → Source events; Repository ownership → Collaboration inbox; Resource.Information → File revisions; Project → Inclusion.

<a id="程式安置"></a>

## Code placement

- For creation, transfer, archival, and authorization, first consult `repository`. For revision history and branch operations, consult [Version Model](model.md#資料版本控制最小-domain-module).
- Consult `issue` for work state and comments, and `issue-relation-graph` for parent-child and dependency relationships. Labels, milestones, discussions, and Wiki revisions each have independent modules.
- Consult `activity` for check-in and check-out, and `location` for distances and coordinates. Consult `pulse`, `contribution`, and `traffic` for activity overview, contribution statistics, and traffic, respectively.
- When tracing event effects, first distinguish automation execution (`actions`), watch policies (`subscription`), personal inbox (`inbox`), and group delivery (`delivery`).

- Announcement publication, revision, and withdrawal belong to `announcement`. Repository files and fixed revisions belong to Resource.Information.
- Knowledge-entry claims, evidence, verification, and publication belong to Resource.Information. For planned capabilities see [Design Proposals](../../operations/resource/domain/information/knowledge-entry-design.md).

<a id="公開入口"></a>

## Public Entry Points

[Public contracts](contracts) · [Operations and verification](ports.md) · [Issue and Comment Management (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/repository-issues.spec.ts).

[Announcement Receipt, Read State, and Revocation (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts)

<a id="群聊與證據"></a>

## Group Chats and Evidence

See [Account](../../governance/iam/CONTEXT.md#渠道綁定與交互) for group matching and presence checks.

Within Channel, `conversation` maintains policies, sources, and human decisions; `confirmed-item` derives usable items from valid evidence and maintains confirmed conversation dates and reminders. Notification’s `daily-digest` manages subscriptions and digest windows. Repository supplies current repository eligibility. Channel checks evidence, Notification checks subscription windows, and Resource.Intangible enforces inference budgets. For collection and review start with [Conversation Use Cases](../../communication/channel/application/commands/conversation-services/conversation); for reads and disclosures consult [Queries](../../communication/channel/application/queries/conversation-services/conversation). See [Conversation Architecture](../../../../docs/design/line/conversation/architecture.md) for cross-module transactions.

<a id="公告時間排序切換"></a>

## Announcement Time Ordering Switch

Before the first switch, confirm the target project and default database, deploy the contentAnnouncements composite index, and wait until it is available. Pause legacy announcement writes, then run `pnpm check:announcement-publication <projectId>`. If time fields are missing, the command exits with a nonzero status; only after obtaining data-change authorization add `--write` to backfill using document creation times. Repeat the read-only check to confirm missing is 0, then switch read/write versions and resume publishing. If rolling back to legacy writers, recheck before switching again. The new version continues reading in descending publication and document-key order; revisions do not modify publication time. Old lists loaded across versions must refresh from the first page. Only absent cursors request the first page; malformed, out-of-range, or old cursors unresolvable in the current source return invalid, while still-resolvable old cursors retain continuation behavior.

<a id="個人公告收件匣讀取"></a>

## Personal Announcement Inbox Reads

The personal inbox retains its complete-result contract. Account and candidate repository discovery use existing sources. Candidate accounts, deduplicated candidate repositories, and announcement candidates each have an engineering capacity of 500. Read announcements using the remaining candidate budget within the same source authorization snapshot, retrieving one extra record to determine overflow. Exceeding the limit returns `limit` (HTTP 422), disclosing neither partial lists nor read receipts. Only complete results are sorted by original publication time and identifier; receipts are read in the same snapshot in batches of at most 100 documents and compared with current announcement revisions. Internal query costs of account and repository discovery require separate acceptance; the entire RPC is not claimed to read only 501 documents.

<a id="依驗收目標選模組"></a>

## Select modules by verification goal

- [announcement](domain/content/README.md) — Verify read eligibility for restricted-source announcements.
- [confirmed-item](../../communication/channel/domain/confirmed-item/README.md) — Verify correspondence between confirmation dates and original evidence.
- [conversation](../../communication/channel/domain/conversation/README.md) — Verify evidence availability after group policy changes.
- [daily-digest](../../communication/notification/domain/daily-digest/README.md) — Check the next digest window after unsubscribing.
- [file](../../operations/resource/domain/information/file/README.md) — Verify that fixed references still point to the original revision after file updates.
- [knowledge-entry](../../operations/resource/domain/information/knowledge-entry/README.md) — Recheck reader-visible content after withdrawal.

- [actions](domain/actions/README.md) — Distinguish workflow definitions from individual execution results.
- [activity](domain/activity/README.md) — Verify handling of check-out without prior check-in.
- [Version control](domain/version-control/README.md) — Snapshot lineage and branch transitions.
- [branches](domain/version-control/branches/README.md) — Check target commits before and after branch movement.
- [commits](domain/version-control/commits/README.md) — Check commit relationships with parent versions.
- [contribution](domain/insights/contribution.md) — Recompute contributions for the same period from source records.
- [delivery](domain/delivery/README.md) — Revalidate delivery eligibility when bindings become invalid.
- [discussion](domain/discussion/README.md) — Verify the discussion to which an answer belongs.
- [fork](domain/version-control/fork/README.md) — Verify fork source and new resource identity.
- [inbox](../../communication/notification/domain/inbox/README.md) — Verify read state of the same event in different recipients' notification threads.
- [issue](domain/issue/README.md) — Compare same-numbered Issues in two repositories to verify closing affects only the target Issue.
- [issue-relation-graph](domain/issue-relation-graph/README.md) — Check handling of cycles in parent-child or dependency relationships.
- [label](domain/label/README.md) — Check identity of same-named labels across repositories.
- [location](domain/location/README.md) — Verify distance results when an address lacks coordinates.
- [milestone](domain/milestone/README.md) — Verify repository ownership of Issues and milestones.
- [pull](domain/review/README.md) — Compare differences between source and target revisions.
- [pulse](domain/insights/pulse.md) — Verify events at statistical window boundaries.
- [push](domain/version-control/push/README.md) — Check handling when the base version is stale.
- [repository](domain/repository/README.md) — Compare repository ID and direct assignments before and after transfer.
- [subscription](../../communication/notification/domain/subscription/README.md) — Verify event windows when unwatching and watching again.
- [tags](domain/version-control/tags/README.md) — Verify revisions referenced by tags.
- [traffic](domain/insights/README.md) — Check visit-count criteria in the same time period.
- [wiki](domain/wiki/README.md) — Reread the old revision after updating a page.

<a id="定位與活動施工入口"></a>

## Location and Activity Implementation Entry Points

First read [Responsibilities and Fields](model.md#定位與活動的目標歸屬), [Operation Terminology](language.md#操作意圖與活動事實), and [Implementation Sequence](#plan-定位與活動分期). Target designs in diagrams do not imply production activation.

| Question                            | Entry Point                                                 | Diagram                                                                       |
| ----------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------- |
| How do sources and storage connect? | [Current Deployment](#architecture)                         | architecture-beta                                                             |
| How are rules divided?              | [Module Design](#spec-目標模組依賴)                         | classDiagram                                                                  |
| Who provides the center point?      | [Location](domain/location/README.md)                       | flowchart                                                                     |
| When is location rejected?          | [Geofence](domain/geofence/README.md#spec)                  | flowchart                                                                     |
| How does a request become a fact?   | [Action](domain/action/README.md#spec-現行寫入時序)         | sequenceDiagram                                                               |
| Which state transitions are valid?  | [Activity](domain/activity/README.md#spec-現行場次生命週期) | stateDiagram-v2                                                               |
| Which records change together?      | [Activity Model](domain/activity/README.md#architecture)    | erDiagram                                                                     |
| How is automation distinguished?    | [Actions](domain/actions/README.md)                         | [Workflow Separation](domain/actions/README.md#spec-工作流程與打卡分流--spec) |

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="責任邊界"></a>

### Responsibility boundary

Belongs to `repository`. See [Charter](CONTEXT.md) for business boundaries and [Domain Map](../../domain-map.md) for cross-domain relationships.

<a id="領域模組"></a>

### Domain modules

- [Knowledge Entries](../../operations/resource/domain/information/knowledge-entry/README.md)
- [Text Announcements](domain/content/README.md)
- [File Revisions](../../operations/resource/domain/information/file/README.md)
- [Group Chat Evidence](../../communication/channel/domain/conversation/README.md)
- [Confirmed Items](../../communication/channel/domain/confirmed-item/README.md)
- [Daily Summaries](../../communication/notification/domain/daily-digest/README.md)

- [Collaboration Inbox](../../communication/notification/domain/inbox/README.md)
- [Repository Watching](../../communication/notification/domain/subscription/README.md)
- [Group Delivery Eligibility](domain/delivery/README.md)
- [Repositories and Ownership](domain/repository/README.md)
- [Issue Lifecycle](domain/issue/README.md)
- [Issue Relationships](domain/issue-relation-graph/README.md)
- [Discussions and Answers](domain/discussion/README.md)
- [Labels](domain/label/README.md)
- [Milestones](domain/milestone/README.md)
- [Wiki Revisions](domain/wiki/README.md)
- [Location Positioning](domain/location/README.md)
- [Check-in and Check-out](domain/activity/README.md)
- [Contribution Statistics](domain/insights/contribution.md)
- [Activity Statistics](domain/insights/pulse.md)
- [Workflows](domain/actions/README.md)
- [Traffic Observations](domain/insights/README.md)
- [Branches](domain/version-control/branches/README.md)
- [Version Commits](domain/version-control/commits/README.md)
- [Resource Forking](domain/version-control/fork/README.md)
- [Pull Changes](domain/review/README.md)
- [Push Changes](domain/version-control/push/README.md)
- [Version Tags](domain/version-control/tags/README.md)

<a id="現行活動拓撲"></a>

### Current Activity Topology

One application handles both entry points. The diagram shows logical wiring; transactions and event handling run within the modular monolith. See [Operation Entry Points](ports.md).

- Repository Application；MINI App；LINE Messaging。
- Operations (in Repository Application); Activity Adapter (in Repository Application); Firestore.
- MINI App → Operations；LINE Messaging → Operations；Operations → Activity Adapter。
- Activity Adapter → Firestore。

Retain this deployment when extracting pure rules. Source transactions persist necessary pending deliveries together; independent consumer failures do not roll back established activity.

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="spec-驗收案例"></a>

<a id="驗收案例"></a>

### Verification cases

Source stops disclosing → Revalidate required evidence; Revalidate required evidence (any source missing) → Mask protected derived content; Revalidate required evidence (all remain valid) → Check current reader eligibility.

[Delivery stages](CONTEXT.md) · [Operations and eligibility](ports.md) · [Decision criteria](model.md) · [Responsibility boundary](#architecture)

<a id="對照案例"></a>

### Comparison cases

Readable published content → Revoke sole source read permission; Revoke sole source read permission → Requery list; Revoke sole source read permission → Requery reference by original identifier; Requery list → Must not disclose protected content; Requery reference by original identifier → Must not disclose protected content.

[Charter](CONTEXT.md) · [knowledge-entry.ts](../../operations/resource/domain/information/knowledge-entry.ts)

Private repository transfers from A to B → Retain repository ID and revalidate read rights by current ownership; Private repository transfers from A to B → Retry initial repository creation request; Private repository transfers from A to B (subsequently transfers back to A) → Retry initial repository creation request; Retry initial repository creation request → Must not create another repository using old receipt.

[Charter](CONTEXT.md) · [repository.ts](domain/repository/repository.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-lifecycle.test.ts)

<a id="跨層驗收"></a>

### Cross-layer Acceptance

| Synthetic Case                                                                        | Expected Observable Result                                                                 |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Same person checks in concurrently at two available repositories                      | At most one pairable session, with no new success event on failing side                    |
| Authorization remains valid, retry same receipt, intent, and generation               | Return existing success without repeated commit                                            |
| Different fingerprint for same fingerprinted receipt, or different receipt generation | Receipt decision conflict, old data unchanged                                              |
| Geofence enabled but no usable distance                                               | location-required; no new session or success receipt                                       |
| Attempt to pair old session after source transfer                                     | New generation cannot check out an old session                                             |
| Read lists or coordinates after revocation                                            | Recheck read access without leaking protected evidence                                     |
| New check-out with enterprise affiliation                                             | Verify generation, time, required pending deliveries, and absence of coordinates in events |

Verify transaction concurrency and authorization separately using [Integration Entry Points](ports.md) and emulators.

<a id="使用者旅程與交付範圍"></a>

### User Journey and Delivery Scope

The person initiates check-in/check-out from MINI App or a bound group. The diagram below focuses on [Activity Transaction](../../../infrastructure/persistence/repository/firestore/activity.server.ts) decision order.

- Current eligibility and specified expected generation pass? (No) → Reject or conflict; Current eligibility and specified expected generation pass? (Yes) → Existing receipt?; Existing receipt? (Yes) → Reconcile without duplicate writes.
- Existing receipt? (No) → Repository archived?; Repository archived? (Yes) → Reject or conflict; Repository archived? (No) → Geofence decision.
- Geofence decision (missing location, insufficient accuracy, or out of range) → Return corresponding location error; Geofence decision (not configured or passes) → Pairing valid?; Pairing valid? (No) → Reject or conflict.
- Pairing valid? (Yes) → Atomic commit, reread session according to permissions.

[Retry Reconciliation](domain/activity/README.md#spec-對照案例) · [Geofence Boundaries](domain/geofence/README.md#spec-圍欄政策候選--spec) · [Session Pairing](domain/activity/README.md#spec-活動事實與配對--spec)

The first phase accepts compatibility with existing behavior. Movement and rest lifecycles remain candidate designs pending decision.

[Business Decisions](#todo) · [Lifecycle](domain/activity/README.md#spec-現行場次生命週期)

<a id="spec-目標模組依賴"></a>

<a id="目標模組依賴"></a>

### Target Module Dependencies

Arrows indicate usage relationships. Coordinator represents application use case coordination; actual transactions are implemented by existing Adapters. Diagram types are design roles, not requirements to build class frameworks.

- Coordinator：execute(intent)；Action：action、requestId；Location：sitePoint(site)、distanceInKm(a,b)。
- Geofence：checkGeofence(radius,distance,accuracy)；Activity：checkInOutDecision(active,intent,now)；Coordinator ⇢ Action : receives。
- Coordinator ⇢ Location : resolves；Coordinator ⇢ Geofence : checks；Coordinator ⇢ Activity : decides。

Read current authorization and in-transaction snapshots before passing pure values. Geofence does not query repositories, Location does not determine eligibility, and the proposed Action module does not write events. Workforce owns the pairing decision and requires atomic writes.

<a id="施工順序"></a>

## Implementation sequence

Preserve resource identity and revalidate access after transfer.

<a id="plan-定位與活動分期"></a>

<a id="定位與活動分期"></a>

### Location and Activity Phases

The following is a candidate plan. Module separation in phases 2 and 3 requires approval first, and phase 5 requires a separate business decision. Each phase is independently verifiable and does not restrict ordinary fixes or Workflow changes.

1. Search read/write consumers, exports, and tests using the [Field Table](model.md#定位與活動的目標歸屬). Preserve original inputs, responses, and reread results as compatibility baselines.
2. Fix coordinate parsing and units according to [Location](domain/location/README.md#plan), then extract pure policies according to [Geofence](domain/geofence/README.md#plan). Compare responses and transaction effects case by case without migrating data.
3. Align intents and receipts across both entry points according to [Action](domain/action/README.md#plan), retaining existing operation IDs. Verify Workflow in [Actions](domain/actions/README.md#plan) is unaffected.
4. Verify global pairing, generations, history, and events according to [Activity](domain/activity/README.md#plan). For any differences, preserve a minimal counterexample, revert that phase's wiring, then investigate.
5. Complete [Open Decisions](#todo) for movement and rest first, then change contracts, pure decisions, transactions, queries, entry points, and UI in sequence. Accept each start and end operation as a pair.
6. Verify each phase according to the [Acceptance Matrix](#spec), then rerun cross-entry cases last. For type and dependency changes, run `pnpm typecheck` and `pnpm check:dependencies`.

<a id="todo"></a>

<a id="待核對"></a>

## Pending verification

- [ ] Preserve resource identity and revalidate access after transfer, including operation and test paths.

<a id="活動分期驗收與待決事項"></a>

### Activity Phase Acceptance and Open Decisions

- [ ] Record legacy data, receipts, and compatibility baselines of both entry points, including test paths.
- [ ] Check error precedence, boundary values, and units after separating location and geofence.
- [ ] Verify cross-repository contention, transfers, revocation, delayed commands, and event deduplication.
- [ ] Decide whether movement and rest require valid check-in, whether overlap is allowed, and how unfinished intervals are handled on check-out.
- [ ] Decide authorization, location requirements, time sources, offline retries, data retention, and event visibility for each of the four new intents. Do not create production routes or backfill history before approval.

**Current · repository** — Use this charter for current behavior. Target membership does not activate a second writer. [Target and transfer conditions](../../responsibility-transfer.md) · [L2 review](../AGENTS.md)
