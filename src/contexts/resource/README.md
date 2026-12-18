<a id="resource--營運資源"></a>

# Resource · Operational Resources

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Evaluate needs, availability, commitment, usage, and evidence separately; candidate capabilities are not considered enabled.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Resource · Operational Inputs"]
    Root --> N1["Human · Workforce participation"]
    Root --> N2["Financial · Budget, allocation, expenditure, settlement, Points ledger"]
    Root --> N3["Physical · Physical resources"]
    Root --> N4["Information · Files, revisions, knowledge, retrieval, and reference use cases"]
```

[Human Operational Participation Use Cases](domain/human/model.md) are available, [Physical Inventory](domain/physical/model.md#物品與異動) has an internal transaction skeleton, and [Equipment Reservations](domain/physical/model.md#排他預約判定) remain a candidate. [Information](ports.md#資訊來源) is integrated with Content.File inventory and Issue evidence writes. [Financial](ports.md#財務純契約) unifies budget, allocation, expenditure, settlement, and receipt models and named use cases; Information unifies file, revision, retrieval, and knowledge state transitions and use cases. Finance and Points contracts, models, use cases, and collection ownership belong to Resource, preserving compatibility of existing Operation IDs, collection names, data paths, and transaction wiring. Confirm four resource types and source boundaries in the [Charter](CONTEXT.md), then consult [Terminology](language.md), [Model](model.md), and [Contracts and Acceptance](ports.md).

| Question to Answer                                              | Document                                                    |
| --------------------------------------------------------------- | ----------------------------------------------------------- |
| Who needs which capabilities, and what has been delivered?      | [PRD · Product Requirements](PRD.md)                        |
| Who calls whom, and who owns transactions and data?             | [ARCHITECTURE · Architecture and Boundaries](#architecture) |
| Why model separately, and how are data identified and stored?   | [DESIGN · Domain and Data Design](DESIGN.md)                |
| What are inputs, outcomes, failures, and acceptance conditions? | [SPEC · Behavior Specification](#spec)                      |

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="目標協作"></a>

### Target Collaboration

The diagram represents business responsibilities. Dashed lines indicate unwired capabilities and solid lines current collaboration. Governance levels do not determine code dependency direction.

- Enterprise -.Governance policy.-> Resource; Organization -.Allocation needs.-> Resource; Repository -.Equipment and quota needs.-> Resource.
- Financial includes budgets, intents, settlement, and an independent Points ledger; Information (authorized summaries, specified revisions) → Operational references.
- Information (inventory) → File list; Information (verify fixed references) → Repository.Issue; Repository → Repository.Action.
- Repository.Action (participation intent) → Human; Human (authorized records) → Repository.Activity; LINE group (verified interaction) → Human.
- Physical resources.

Each resource type determines availability and commitment according to its own [Model](model.md). Enterprises or organizations with independent use cases may call named capabilities according to governance scope. Current Human check-in still uses the specified Repository as operational scope.

<a id="architecture-現行結構"></a>

<a id="現行結構"></a>

### Current Structure

| Change Purpose                                    | Source and Responsibility                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Preserve existing client compatibility            | [Repository Activity](../repository/contracts/operations/activity/repository-activity.contract.ts) retains operation IDs, using [Resource Schema](contracts/participation-schemas.ts)                                                                                                                        |
| Integrate trusted identity and source permissions | Bootstrap assembles [MINI App](../../bootstrap/operations/repository/activity.server.ts) and [LINE](../../bootstrap/operations/line-messaging/line-group-interaction.server.ts). Account provides identities and group bindings; Repository provides current repository permissions, ownership, and settings |
| Decision rules                                    | [Human Domain](domain/human/) handles participation eligibility, valid sessions, geofencing, and intent matching. Decisions are independent of Firestore                                                                                                                                                     |
| Coordinate commands and queries                   | [Human Participation Operations](application/commands/human/operate-participation.ts) distinguish snapshots and writes, revalidating authorization through [Read/Write Interfaces](application/ports/out/human/participation.ts) on each attempt. New events are dispatched only after commit                |
| Persist and publish                               | [Activity Adapter](../../infrastructure/persistence/repository/firestore/activity.server.ts) maps existing collections, committing activity events through Repository Event Bus. [Group Receipts](../../infrastructure/persistence/repository/firestore/group-check-in.server.ts) store interaction results  |

<a id="交易與事件"></a>

### Transactions and Events

- MINI App or group entry point → Original transaction: Verified operation
- Original transaction → Source and storage interfaces: Check current identity, target, and permissions
- When applicable: Authorization passes
  - Original transaction → Human: Participation intent and authorization snapshot
  - Human → Source and storage interfaces: Read receipts and required source facts in sequence
  - If: New operation succeeds
    - Human → Source and storage interfaces: Stage session, pointer, receipt, event, and required pending deliveries
  - Otherwise: Retry or reject
    - Human → Original transaction: Existing result or rejection reason
- When applicable: First processing of group interaction
  - Original transaction → Source and storage interfaces: Record interaction result and stage reply
- Original transaction → Source and storage interfaces: Atomic commit
- Original transaction → MINI App or group entry point: Committed result

Transaction exceptions roll back the complete write. Independent consumers handle processing after commit; delivery failures retry through existing event mechanisms. Finance uses eligible check-out observations, with financial decisions retained by the [Consumer](application/event-handlers/financial/receive-checkout.ts).

<a id="資料權威"></a>

### Data Authority

[Resource Collection Inventory](firestore-collections.json) registers humanParticipation for movement, breaks, attendance correction, and leave. New operations share [Source Authorization](../../bootstrap/operations/repository/actions/human-action.server.ts) with [Repository.Action](application/queries/human/eligible-participation.ts) and Activity, rechecking eligibility in the same transaction. [Human Use Cases](application/commands/human/manage-human.ts) coordinate reads and writes; leave and attendance correction share [Review and Withdrawal Rules](domain/human/request-review.ts). Human determines participation transitions and Resource owns the global activeCheckIns pointer; existing Activity observations and events retain the [Repository Inventory](../repository/firestore-collections.json) and original transaction. This division does not authorize other Contexts to read or write collections directly. See [Data Design](DESIGN.md#現行參與資料) for identities, generations, and historical retention.

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="spec-現行操作"></a>

<a id="現行操作"></a>

### Current Operations

The following use `repository.activity.` as a common prefix. Field types and formats follow [Public Operations](../repository/contracts/operations/activity/repository-activity.contract.ts) and [Input and Output Validation](contracts/participation-schemas.ts). Self is obtained from trusted identity, and operation scope includes `ownerId` and `repositoryId`.

| Operation       | Key Inputs                                                     | Observable Result after Success                                                                                                 |
| --------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `checkIn`       | `requestId`, optionally expected Owner generation and location | Returns `ok`. Reread shows a new session and valid personal pointer                                                             |
| `checkOut`      | Same as above; MINI App must specify `sessionId`               | Returns `ok`. Original session has check-out time and original pairing is removed                                               |
| `list`          | Optional person, start/end times, session identifier           | Returns archive state, generation, management eligibility, personal current session, cross-repository hint, and visible details |
| `participation` | Optional person and start/end times                            | Returns deduplicated, sorted personnel list and daily check-in counts                                                           |

[LINE Group Commands](application/commands/human/group-check-in.ts) additionally resolve using binding and event time; group check-out uses `requestedAt`. Unbound, disabled, unauthorized, or multiple eligible targets return `unbound`, `disabled`, `forbidden`, and `ambiguous`, respectively. Unidentified self returns `unauthenticated`.

<a id="寫入驗收"></a>

### Write Acceptance

See the [Participation Contract](ports.md#human-參與配對) for preconditions and commit sequence. Each row is accepted when other conditions hold.

| Scenario                                                                                             | Expected Result                                                                                                                       |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Only repository summary or external collaborator read access, without self or membership eligibility | `forbidden`. No session reads or attendance                                                                                           |
| Specified expected generation differs from current generation                                        | `conflict`; old receipts cannot be retried across generations                                                                         |
| Already successful and authorization remains valid; retry same request and intent                    | Reuse successful result even if repository is archived. Sessions and events are not duplicated                                        |
| New-format receipt with same key but different intent fingerprint                                    | `conflict`. Legacy receipts are compared by existing action, specified session, and generation                                        |
| New mutation after archival                                                                          | `conflict`. Do not fabricate check-out                                                                                                |
| Same person checks in concurrently across two repositories, both remaining valid                     | At most one succeeds; other returns `conflict`, and reread shows only one valid pointer                                               |
| No check-in, check-out in another repository, mismatched specified session, or corrupted pointer     | `conflict`. No new success facts                                                                                                      |
| Group check-out request predates current check-in                                                    | `conflict`. Equal times can pair; check-out time is not earlier than check-in                                                         |
| Check in again at an eligible repository after original source becomes invalid                       | Pointer may be replaced; old session and original ownership remain unchanged                                                          |
| Failure during commit                                                                                | Entire transaction rolls back. If the result is unknown, retry using original request identifier and reverify eligibility and receipt |

Business rejection writes no success sessions, success receipts, or activity events. Groups may separately record rejection and reply. See [Pairing Design](DESIGN.md#有效配對) for full valid pairing decisions.

<a id="定位邊界"></a>

#### Location Boundary

Skip geofencing when no radius is configured. When enabled, let `r` be radius, `d` distance, and `a` accuracy, all measured in meters; apply [Geofence Rules](domain/human/check-geofence.ts) in order.

| Condition            | Result                    |
| -------------------- | ------------------------- |
| Distance unavailable | `location-required`       |
| `d − a > r`          | `outside-geofence`        |
| `d + a > r`          | `location-inaccurate`     |
| `d + a ≤ r`          | Continue pairing decision |

<a id="查詢驗收"></a>

### Query Acceptance

- **MUST** limit personnel scope according to current eligibility. Ordinary users query only themselves, while managers can filter by members. Specified receipt sessions return only the person's own matching records.
- **MUST** apply `[from, until)` by check-in time. General details list at most 50 records in descending check-in time order; current pairing is resolved separately.
- **MUST** split days using `Asia/Taipei`. Full statistics exceeding 5,000 records must error rather than representing truncated results as complete.
- **MUST NOT** reveal other-repository sessions or coordinates through valid pairing hints.

<a id="候選能力驗收門檻"></a>

### Acceptance Thresholds for Candidate Capabilities

| Category                          | Evidence Required before Activation                                                                                      | Still to Decide                                                                                                 |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Workforce allocation              | Assignment and actual participation independently traceable; original allocation identifiable without check-in           | Scheduling source, cross-operation conflicts, effects of leave on allocation                                    |
| Additional financial reservations | Retrying the same spend does not consume capacity twice, and rejection leaves no partial deduction                       | Reservation and release timing, retain [Existing Capacity and Transaction Boundaries](#spec-財務容量與交易證據) |
| Physical equipment                | Verify exclusive contention, retries, and reconciliation using [Equipment Acceptance Table](ports.md#設備預約候選契約)   | Time-range endpoints, cancellation, maintenance periods, and authorization policy                               |
| Information references            | Updating documents does not rewrite fixed revisions; references cannot bypass source read authorization after revocation | Revision retention, withdrawal, and disclosable fields                                                          |

<a id="驗證入口"></a>

### Verification Entry Points

[Domain Boundary Values (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/domain/participation.test.ts) · [Group Eligibility (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/application/human/group-check-in.test.ts) · [Public contracts (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/access-activity-operation-contracts.test.ts) · [Transactions and Concurrency (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/activity.test.ts) · [Named Permissions (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-named-access.test.ts) · [Group Retries (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-interaction.test.ts)

The above are traceable test entry points. Candidate capabilities have no delivery acceptance yet.

<a id="human-最小模型"></a>

### Minimal Human Model

This section corresponds to [Human Operations](ports.md#人力操作). See [Current Operations](#spec-現行操作) for existing check-in and check-out. Retain only Participation and Leave, without deriving wages, working hours, or schedules.

| Behavior                  | Inputs and Preconditions                                      | After Success                                                                                          | Rejection Scenarios                                                              |
| ------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| StartMovement, StartBreak | Self, operation, interval kind, trusted operation time        | Record start time                                                                                      | Time moving backwards, same-kind interval unfinished                             |
| EndMovement, EndBreak     | Self, same operation, started same-kind interval              | Preserve start/end times; may start again                                                              | Not started, mismatched kind, already ended                                      |
| CorrectParticipation      | Self, correction start/end, reason, optional original session | Preserve original observation and correction evidence; standalone correction if entire session missing | Reversed interval, future time, blank reason, impersonation of another's session |
| RequestLeave              | Self, start and end times                                     | Create pending application                                                                             | Empty interval, reversed interval, invalid time                                  |
| ApproveLeave, RejectLeave | Authorized reviewer, pending identifier                       | Store decision maker and time                                                                          | Unauthorized, repeated disposition                                               |
| CancelLeave               | Applicant and pending identifier                              | Preserve cancellation fact                                                                             | Not applicant or already closed                                                  |

- **MUST** execute using source-confirmed self and scope. Trusted side verifies identifiers and times, using Unix milliseconds.
- **MUST** retain original check-in and check-out evidence. Corrections do not fabricate real-time location, republish original events, or automatically rewrite financial outcomes.
- **MUST NOT** treat leave as check-out or infer completed shift reassignment from approval.
- **MUST** preserve original state on rejection. In production wiring, operations, immutable facts, and retry receipts must commit together.

<a id="spec-第一版操作政策"></a>

<a id="第一版操作政策"></a>

#### First-version Operation Policies

- **MUST** pair movement and breaks separately, allowing overlaps and interleaved ends. Check-out is not blocked by unfinished intervals and does not fill missing end times. Intervals belong to the person and operation and can be used without a check-in session.
- **MUST** have applicants submit their own attendance correction and leave in organization repositories. Only another person currently eligible to manage may approve or reject. Applicants may withdraw only their own pending applications.
- **MUST** retain applicant, content, decision maker, and time for closed applications. Approved attendance correction appears as an independent correction record; unapproved applications do not count as valid corrections.
- **MUST** allow detail reads only by the person and current organization repository managers. Isolate by current Owner generation after transfer; archival prevents new mutations.

<a id="spec-資訊清冊與固定引用"></a>

<a id="資訊清冊與固定引用"></a>

### Information Inventory and Fixed References

- **MUST** query according to trusted identity and current source permissions first. Readable empty repositories return empty inventories; lack of permission retains the source's invisible result.
- **MUST** project file identifier, title, current revision identifier, and revision number from Content.File, sorted by title then file identifier. The inventory contains neither body content, object paths, nor authorization snapshots.
- **MUST** verify source, scope, asset, and revision for fixed references. Reject incorrect repository, incorrect file, missing revision, and revocation; do not substitute the latest revision.
- **MUST** retain relationship ownership in Issue, verifying operation, source permissions, ownership generation, and specified revision in the same write transaction. Revalidate according to current source policy after transfer; historical references grant no new permissions.
- **MUST NOT** change operation identifiers or data shapes of existing File lists, history, downloads, or Issue evidence.

<a id="spec-財務容量與交易證據"></a>

<a id="財務容量與交易證據"></a>

### Financial Capacity and Transaction Evidence

- **MUST** calculate available points as nonnegative safe integers under the same budget identifier and generation. Capacity must not be negative after deducting unreclaimed child allocations and direct consumption; previously consumed child amounts are not deducted again from the parent.
- **MUST** project only budget scope, two generations, version, capacity, allocation, direct consumption, and available quota in the capacity summary. Finance separately authorizes current and historical rates.
- **MUST** have Points verify current eligibility, issuer, and holder within the original transaction, then check transaction ID, source organization, and financial intent. Named reconciliation receipts disclose only transaction identifiers, types, deltas, and original transaction references.
- **MUST** check issuance identifiers, positive safe integer amounts, and direction. Reversal requires a different identifier, equal opposite delta, and correct original transaction reference. Unauthorized or absent receipts retain forbidden; contradictory evidence returns mismatch.
- **MUST NOT** adjust budget and ledger write boundaries, authorization, retries, reversal restoration, or original-currency settlement policy. Financial does not introduce ledgers or cross-domain writes.
