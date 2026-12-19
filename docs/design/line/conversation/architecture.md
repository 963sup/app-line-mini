<a id="群組交談交易與交付設計"></a>

# Group conversation transaction and delivery design

[Current architecture · LINE integration and runtime constraints](../../../development/architecture.md#line-整合與執行環境約束)

Message governance follows the [collection policy](../group/message-policy.md) and [message lifecycle](../group/message-policy.md#生命週期). This document defines effective boundaries between transactions, external models and LINE delivery; [Resource.Intangible](../../../../src/contexts/operations/resource/CONTEXT.md#群聊與證據) decides whether evidence can be used. IAM supplies current binding facts and Repository supplies access to the source. A confirmed suggestion still requires a decision by its destination. Git retains product comparisons and historical acceptance.

<a id="資料流與提交點"></a>

## Data flow and commit points

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A["Webhook verified and parsed"] --> B["Record group departures first in each batch"]
    B --> C{"Events selected?"}
    C -->|No| Bad["HTTP 400"]
    C -->|Yes| Jobs{"Any jobs to queue?"}
    Jobs -->|Yes| Queue["Inbox"] --> D["Conversation checks policy, binding and source, then writes atomically per group"]
    Jobs -->|No| D
    D --> E["Answer group ID requests first"]
    E --> F["Process pending attachments and candidates"]
    F -->|Complete| G["Run remaining commands, including summaries and Q&A"]
    G -->|Applicable steps succeed| H["HTTP 200"]
    F -->|Transient failure remains| Retry["Report failure and await redelivery"]
```

Wait for each step in sequence; no batch-wide transaction. Non-inline work can enter Firestore `lineJobs`, retaining destination, event ID, lease and status. Summary commands first obtain authorized version in transaction, call OpenAI outside transaction, write back after [pre-commit summary revalidation](../group/message-policy.md), then deliver via LINE. Failures in event selection, inbox or attachment processing preserve committed departures. [Receipt order](../../../../src/adapters/in/line/receive.server.ts) · [Bootstrap wiring](../../../../src/bootstrap/operations/line-messaging/line-webhook.server.ts) · [Job inbox implementation](../../../../src/infrastructure/persistence/messaging/line-inbox.server.ts) · [Collection Operation](../../../../src/bootstrap/operations/line-messaging/line-conversation.server.ts) · [Summary use case](../../../../src/contexts/communication/channel/application/commands/conversation-services/conversation/summarize-conversation.ts)

<a id="架構取捨"></a>

## Architecture trade-offs

| Boundary                      | Current state and decision                                                                                                                                                                                                    | Subsequent acceptance conditions                                                                                                                   |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Event received/work completed | Retain existing lineJobs inbox. Before responding early to Webhook, identify recoverable events, commit points and legally retainable data. Avoid duplicating raw event tables.                                               | Simulate interruption after job commit and before Conversation write; redeliver same event and verify each step resumes without duplicate effects. |
| Source/derived result         | Reuse Conversation source lifecycle, Firestore transaction and model Ports. Infrastructure integrates providers and media storage separately.                                                                                 | Revocation, unsend or source edit during model computation must prevent old results reappearing in queries or delivery.                            |
| Candidate/human decision      | Conversation stores confirmation state for explicitly submitted text; notification page queries by source policy. Reading a notification cannot confirm a candidate. The destination decides adoption under its own contract. | Record actor and verify current permission; repeated adoption causes only one formal state transition.                                             |
| Runtime                       | Reuse persistent leases. Before adding background executors, verify deployment platform wake-up, recovery and reclamation capabilities; no in-memory single-instance coordination.                                            | Persistent state determines outcomes for two concurrent claimants, lease expiry and process restart.                                               |

See [operation guide](../../../development/integrations/line/conversation/README.md) for current human confirmation entry and triggers. Background executors remain a design option.

<a id="一般訊息的候選與人工決策"></a>

## Candidates and human decisions for ordinary messages

Conversation maintains messages, pending extraction source IDs, candidates and versions in one policy snapshot. Events first check policy, binding and author in a Firestore transaction, then commit text and pending IDs atomically. Only groups with a candidate extraction time zone specified in policy invoke the model. Old policies retain original behavior.

OpenAI Adapter reads valid text in the same scope, local source dates, Monday-start week boundaries and existing candidates. The model can suggest additions, association, correction or cancellation for three item types, or return empty results. Bootstrap rechecks policy and snapshot version before write-back. Discard stale results and reread pending work; model failure retains pending sources so signed event redelivery can resume. This guarantees business commit idempotency, but concurrency and retries may cause multiple model calls.

Candidates retain type, title, nullable date and assignee, source IDs, stable identity, version and status. Resolve original text, sender and time from sources in the same snapshot; scope follows destination, group and bound resource. Corrections increment version and return to pending confirmation; cancel and reject leave pending confirmation. Source edits or unsend immediately remove affected derived values; reassess remaining valid evidence. Pause candidate review pending recalculation. Confirmed items verify source individually; they may still be viewed, closed and reminded while other messages await extraction.

The [notification page](../../collaboration/notification-threads.md#which-action-changed) reads eligible candidates and original text from Resource.Intangible. Human edits, rejection and confirmation use existing group Operation entry; transaction checks actor, source policy, candidate identity and version. Each feature page reads one projection from confirmed candidates; duplicate confirmation of same version adds no data. Authorized media parsing results and text share candidates. Historical chat TXT is parsed locally; preview filters all parsed results by date, time, display name or message content. Long lists use virtual scrolling. Display names retain original exported text.

<a id="群組快照容量與競爭"></a>

### Group snapshot capacity and contention

Example of [candidate source encoding](../../../../src/infrastructure/persistence/channel/firestore/conversation.server.ts). A snapshot contains A, B and C in order; referencing A, C and B stores indices 0, 2 and 1, each using 8 bits. Decode using the same snapshot.

A policy lasts at most 168 hours. The processing snapshot holds at most 100 messages and 200 candidates. New withdrawal markers and the latest evidence versions live in independently expiring lineConversationEvidence documents under the group snapshot. See [source lifecycle](../../../../src/contexts/collaboration/repository/model.md#交談證據與後續效果). Firestore single-document cap is 1,048,576 bytes; repeating long source IDs directly exceeds it. Persistence encodes candidate source order as bytes indexing the message array from the same transaction; reads restore stable message IDs. Do not index message, candidate, pending extraction ID or unsend marker fields. One group shares a snapshot contention point, distinct across groups. Retention limits visibility; physical cleanup follows TTL.

Capacity acceptance uses synthetic data at field limits to verify actual Firestore write acceptance, consistent references after reversing message order, parallel same-group commits and retries. JSON size is only a comparison sample. Production throughput, costs and contention require separate evidence.

<a id="媒體來源的交易與保存"></a>

### Media source transactions and retention

`processAttachmentContent` is independent purpose authorization and requires a candidate time zone in policy. Only when current binding, policy expiry, author list and member notice hold may LINE messages join pending parsing. Policies permitting attachment name collection only continue using the existing attachment list.

<a id="diagram-02"></a>

```mermaid
flowchart TD
    W["Batch of signature-verified events"] --> S["Save collected messages and unsends once per group"]
    S -->|Allowed group text| E["Awaiting extraction"]
    S -->|Authorized media pending parsing| B["Fetch file by LINE message ID"]
    B --> A{"Group access and source still valid?"}
    A -->|No| X["Skip source"]
    A -->|Yes, content available| T["Image or PDF OCR, text decoding, audio transcription"]
    A -->|Yes, content absent or fetching blocked| V
    T --> V{"Policy and source valid in transaction?"}
    V -->|Invalid| X
    V -->|Valid but fetch or parsing blocked| Block["Mark as blocked for review"]
    V -->|Valid and parsing ready| E
    V -->|Valid but empty, exceeds limits or unsupported format| O["Exclude media"]
    E -->|Generate candidates| C["Candidate versions and message references"]
    C --> N["Review and edit in Notifications before confirming"]
    N -->|After confirmation| U["Calendar, timeline, to-do or announcement"]
```

Source identity is destination, group, policy generation and LINE message ID. Snapshot retains original group text or attachment event message ID, type and name, sender, time, available file size or audio duration and complete successfully parsed short text. Parsed text is stored separately on the same source while retaining original label. This authorization covers extraction and review. If separately authorized media Q&A enables `includeMediaInAnswers`, policy managers may ask questions referencing parsed sources. Other managers' Q&A and persisted summaries use text messages only. Q&A marks available sources for the model using short codes. On return, verify each verbatim quotation occurs in the specified source, then map codes back to LINE message IDs. Fetch streams and model inputs exist only during processing; application does not retain original media files. LINE upstream content and OpenAI retention depend on provider and deployment account terms.

Apply same-batch same-group events in platform order within one transaction, reading and writing snapshot once. Signature-verified departures commit presence status first; unsend commits before media download and inference. Pending parsing suspends review of old candidates. Only `ready` [media parsing results](../../../../src/contexts/communication/channel/domain/conversation/conversation.ts) enter pending extraction. Record `blocked` and `excluded` separately. Temporary LINE or model failures retain pending state and fail Webhook; see [attachment and candidate retries](../../../development/integrations/line/conversation/WORKFLOW.md#附件與候選重試). Concurrent fetches and model calls may incur duplicate charges, but source accepts only the first still-valid parsing result. Pending extraction and review retain existing versions and transactions. Member unsend, manager deletion, revocation, disablement and expiry constrain media and derived references together.

Manual recovery and Webhook redelivery share the source processing function. Manual operations separately verify manager and policy generation; download and inference occur outside transaction. Unsend or generation change prevents writing back old results. [Adoption boundaries and acceptance](#能力採用邊界)

<a id="每日摘要與未結提醒"></a>

## Daily digests and unresolved reminders

[Schedule scanning](../../../../src/contexts/communication/channel/application/commands/conversation-services/conversation/enqueue-due-digests.ts) fixes cutoff at current invocation start. Firestore uses a single-field index to query only due groups, at most 20 positions per page; stop at an empty page and scan no more than three pages per run. Unprocessed periods retain cursor, resuming each original period even across days. [Schedule entry and delivery quotas](../../../development/integrations/line/conversation/CHECKLIST.md#部署與排程)

<a id="diagram-03"></a>

```mermaid
flowchart TD
    A["UTC cron job finds due periods using each subscription cursor"] --> B{"Still due after recheck?"}
    B -->|No| N["Skip"]
    B -->|Yes| C{"Policy and authorization valid?"}
    C -->|No| X["Remove invalid record without queuing work"]
    C -->|Yes| F{"Next period started?"}
    F -->|Yes| E["expired: retain outcome, no delivery"]
    F -->|No| P["pending: await delivery"]
    E & P --> T["Queue LINE delivery and advance the cursor atomically"]
```

Conversation policy stores recipient, notice record, effective time and increasing subscription version. Each group revalidates current generation in the [same transaction](../../../../src/contexts/communication/channel/application/commands/conversation-services/conversation/scheduled-digest.ts), locating work by policy ID and UTC slot indicated by cursor. Existing Cron also processes other redelivery work.

Only `pending` work enters the following flow. [Delivery content](../../../../src/contexts/communication/channel/application/commands/conversation-services/conversation/scheduled-digest.ts) depends on current snapshot. Unresolved reminders reuse confirmed items after [human review](#媒體來源的交易與保存). If delivery outcome is uncertain, [interpret response by original request fingerprint](../../../development/integrations/line/conversation/WORKFLOW.md#診斷與重送).

<a id="diagram-04"></a>

```mermaid
flowchart TD
    Q["Claim pending delivery work"] --> A{"Recipient, subscription version, policy, resource, binding and expiry valid?"}
    A -->|No| X["Do not deliver"]
    A -->|Yes| W["Read eligible messages for one group, including the start and excluding the end"]
    W -->|Text exists| D["Reuse a matching summary or generate one and verify exact quotes"]
    W -->|No text; skip model| G
    D --> G["Reread version and authorization before delivery"]
    T["Human-confirmed items and closure state"] --> G
    G -->|Revalidated and at least one deliverable item| P["Send a LINE DM to the subscriber using a stable retry key per period"]
    G -->|Authorization invalid or no content| X
    G -->|Source version changed| R["Prepare summary again"]
```

- LINE outbox stores group, destination, policy ID, subscription version, time slot and expiration. Resolve body only at execution; fix request fingerprint including recipient before first send. Delivery is constrained separately by local transaction and external LINE acceptance boundaries. Recover within period using the same LINE retry key; an already-accepted 409 response must include platform acceptance ID. Work expires outside redelivery window. Revocation, cancellation, policy generation change or deletion blocks unsent data; no cross-system atomic transaction spans last authorization check and LINE acceptance.
- Summary is model inference; citations limited to valid text from that group. Schedule window is `[max(subscription start, policy start, slot end − 24h), slot end)`. Manual summary returns the actual covered source time range. Schedule retains one inference cache for the current slot and version, invalidated when source or human decisions change version. Notifications retains review entry; view and reminders share `confirmedTools` projection. Candidates pending review or already unsent cannot become formal reminders.
- Closure time resides on the confirmed to-do or reminder; redelivery does not overwrite first closure time. Original source or candidate updates require review under new version. Subscriptions, closure and jobs follow current policy retention. LINE client retains direct messages already displayed.

<a id="容量與成本"></a>

### Capacity and costs

Each active subscription has at most one slot job per day. Deployment config controls Cron frequency; each run claims at most 20 LINE jobs, sharing quota with other LINE deliveries. Empty slots do not call models. Prepared same-version summaries can be reused; crash after inference and before persistence may incur additional charges. Group revision changes may trigger new inference. Measure snapshot reads, transaction retries and model usage under production load.

Acceptance covers due groups beyond one batch, expired windows, concurrent scans of the same slot, lost response after acceptance and source revocation. Isolated tests do not establish production LINE delivery, costs or TTL delay. [Schedule and clock acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/line-group-notifications.spec.ts) · [Capacity acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-conversation.test.ts)

<a id="能力採用邊界"></a>

## Capability adoption boundaries

Adopt based on named user journeys and source ownership, not by transplanting external code, databases, roles, business models or deployment methods. Research reference: [pinned GroupScribe revision](https://github.com/0rigind1865-bit/GroupScribe/tree/9be781887cf9c5fd9e51f5e927e0f230c1ed9c07). Git retains historical inventory, which is neither current requirements nor acceptance evidence. Human confirmation establishes only conversation decisions; formal Issues, expenses, knowledge publication and content assets still follow source contracts.

<a id="能力與驗收邊界"></a>

### Capabilities and acceptance boundaries

| Capability                         | Adopted scope and necessary evidence                                                                                                                                                                                                                          |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Group identity, notice and records | Valid binding, purposes, author, expiry and notice. Signature verification grants no collection rights; exclusion, unsend, revocation and real-device notice require separate tests.                                                                          |
| Images, documents and audio        | Separately authorized image OCR, PDF, UTF-8 TXT and transcription. Retain source ID, version and parsing status; never invent items for empty content or unsupported formats. Verify device formats and real providers separately.                            |
| Failure recovery                   | Policy manager recovers pending work in the same generation; external calls remain outside transaction and expired sources cannot be written back. Parallel calls may incur duplicate charges; business effects cannot duplicate.                             |
| Extraction and human review        | Text and valid parsed media share candidates; do not guess unknown dates or assignees. Verify rescheduling, cancellation, multiple-source references, version conflicts and confirmation/rejection. Unsend immediately blocks old results.                    |
| Calendar, to-dos and announcements | Tools reads authorized confirmed items and source operations without copying business facts. Ninety-day agenda uses local date window.                                                                                                                        |
| Summaries and Q&A                  | Valid text from a single group with verifiable quotations. Media Q&A separately authorized and restricted to policy manager; exclude from other users' Q&A and persisted summaries. Q&A does not rewrite summary progress.                                    |
| Direct messages and reminders      | Single-group self-subscription, version and slot. Reauthorize before delivery; unresolved items and AI summaries shown separately. LINE acceptance is not delivery; accepted direct messages cannot be recalled.                                              |
| Expenses and files                 | Group-chat expenses are Conversation items; currency separation, exact amounts and source validity must be verifiable. Resource.Financial decides formal claims and reconciliation. Resource.Information requires separate authorization to retain originals. |
| Historical TXT                     | Local preview, without inferring authors from nicknames or automatic backfill. Import contract verifies multiline text, format and source separation.                                                                                                         |
| Prompts and usage                  | Use synthetic or authorized data to verify zero candidates, rescheduling, cross-media, missed and incorrect extraction, wrong quotations, dates and terminal states. Few cases do not establish overall accuracy. Mark unknown provider usage as unknown.     |

<a id="待啟用能力與成本"></a>

### Inactive capabilities and costs

The following preserves activation conditions for existing candidates; it neither asserts delivery nor grants implementation permission.

| Capability                                         | Activation conditions and acceptance                                                                                                                                                                                                                                                                                                               |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Single-group search                                | Existing priority candidate: filter current readable, confirmed, loaded data by group and title. Trim whitespace, preserve timeline order and return to same group on clearing. Do not match original text or transcripts. Clear old results after revocation or account switch. Check current entry first; do not rebuild existing functionality. |
| Batch review and recovery                          | Backlog genuinely prevents individual operation or mistaken rejection needs correction. Revalidate each ID, version, source and eligibility; report success, conflict and invalidity separately. Redelivery adds no commits.                                                                                                                       |
| To-do claiming and reopening                       | Decide claiming policy only when multi-person coordination is needed. If one claimant is allowed, only one concurrent same-version claim succeeds. Old closure redelivery cannot overwrite reopening; formal work beyond conversation retention uses source Operation.                                                                             |
| Cross-group search, summary or Q&A                 | Design only for demonstrated cross-group retrieval or reduced direct message needs. Revalidate current eligibility and revocation per group; verify title filtering or personal subscription composition before considering persistent indexes.                                                                                                    |
| Personal notes                                     | Explicit personal retention need, owner, expiry and deletion permission. Verify account isolation; do not borrow group chat authorization.                                                                                                                                                                                                         |
| File classification and original file reuse        | Specify Resource.Information custody purpose, version, expiry, source and read permissions. Verify revocation, fixed references and secure purge. OCR or nearby times alone do not establish content relationships.                                                                                                                                |
| Historical backfill                                | Requires separate authorization, reliable author identity, source coverage, period, deduplication and purge conditions; retain local preview when evidence is absent.                                                                                                                                                                              |
| Background execution and batching                  | Demonstrate need via latency, load, recovery and actual consumers. Define commit points, group isolation, leases and bounded redelivery; store no extra unauthorized bodies.                                                                                                                                                                       |
| AI usage observation                               | Record purpose, outcome, usage and unknown status per actual request attempt; do not record group text, attachments, prompts or identity. Organization budgets, monthly quotas and cost aggregation require separate approval.                                                                                                                     |
| Formal finance, attendance and commercial features | Group chat candidates do not expand Finance, payroll, HR or employment data permissions. Preserve current Repository activity operations; HR, commercial plans, white labeling and source deployment transplantation are outside this extraction scope.                                                                                            |

<a id="採用驗收"></a>

### Adoption acceptance

Use [Conversation operation guide](../../../development/integrations/line/conversation/README.md), [group conversation integration cases (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-conversation.test.ts), [cross-source journeys (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/line-group-notifications.spec.ts) and [quotation contract (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/conversation-answer.test.ts). Check pending work, recovery, redelivery, concurrency, source unsend, state after rejection, accurate and incorrect quotations under the same intent; test formal capabilities per source. Real LINE events, audio formats, direct-message delivery, production Cron, TTL, costs and provider retention policies still require independent acceptance.
