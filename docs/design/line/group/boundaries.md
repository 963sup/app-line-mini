<a id="line-群組責任與驗收"></a>

# LINE group responsibilities and acceptance

Start with the decision that can fail. A valid group binding identifies a possible scope. It does not authorize message collection, prove attendance or guarantee delivery.

| Decision                                             | Authority                                                                      | Evidence of success                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Which identity, binding and capability window apply? | [IAM.Account](../../../../src/contexts/governance/iam/CONTEXT.md)                         | Current identity, presence, binding revision and applicable time window           |
| Which participation target is eligible?              | [Resource.Human](../../../../src/contexts/operations/resource/ports.md)                   | Interaction outcome for the destination and event. An app link is only a handoff. |
| Can a message be used for this purpose?              | [Resource.Intangible](../../../../src/contexts/operations/resource/CONTEXT.md#群聊與證據) | Valid policy generation, authorized evidence and source version                   |
| Can a collaboration result be recorded or disclosed? | [Repository](../../../../src/contexts/collaboration/repository/CONTEXT.md)                   | Accepted Activity, publication or delivery decision under current source access   |
| Can a confirmed suggestion become work?              | [Project](../../../../src/contexts/collaboration/project/ports.md)                           | Accepted task under the destination contract                                      |

Apply [Domain Map](../../../../src/contexts/domain-map.md) RG-01 through RG-08. The laws below define acceptance. Source contracts determine authorization.

<a id="模組與串接"></a>

## Modules and integration

Resource.Intangible shares policy snapshots, filters authorized unresolved items by time zone and limits each enqueue batch.

- `conversation` manages policies, sources, candidates, human decisions and versions.
- `confirmed-item` derives the Tools view from effective items and maintains confirmed conversation dates and reminders.
- `daily-digest` decides subscriptions and schedules; subscriptions and cursors belong to policy generations.

Routes receive [Webhook](../../../../src/bootstrap/operations/line-messaging/line-webhook.server.ts); Bootstrap wires use cases, transactions and Adapters, preserving each commit boundary. Infrastructure handles LINE signature verification and parsing and OpenAI calls. Application obtains facts through named Ports and coordinates them; Domain handles pure rules only. Provide public contracts according to consumers without generic dispatchers.

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A[Explicit command] --> B[Account resolves identity and checks presence, binding, capability and event time]
    B --> C[Human checks source access and selects a target]
    C --> K[Record outcome and stage reply]
    D[Intangible conversation] --> E[Verify binding, policy and author in transaction; persist authorized source]
    E -->|Download and infer outside transaction| F[Revalidate generation, source version and revocation before commit]
    F -->|After human confirmation| G[Derive item]
    H[Repository publishes IssueClosed] --> I[Repository checks valid binding and source eligibility; decides delivery]
    I --> J[LINE Adapter sends the notification]
```

[Group interaction transaction](interaction.md) · [Source policy](message-policy.md) · [Conversation transaction](../conversation/architecture.md) · [Repository notifications](../../../../src/contexts/collaboration/repository/CONTEXT.md). Group notifications and conversational direct-message summaries retain separate contracts.

**Wired to-do handover.** When a policy reviewer [confirms a to-do candidate](../../../../src/contexts/communication/channel/application/commands/conversation-services/conversation/prepare-conversation-operation.ts), Conversation checks version and evidence and calls a named Project operation via [Bootstrap](../../../../src/bootstrap/operations/line-messaging/conversation-tools.server.ts). Project decides task adoption in the same transaction as conversation confirmation. New types require approval of both contracts.

<a id="八項公理的適用方式"></a>

## Applying the eight axioms

| ID                    | Constraint                                                                                                                                                                                                  | Unified governance           |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| A1 Single ownership   | Each fact has one authoritative writer. Transfer contracts, inventories and reconstruction responsibility together; projections never write back to sources.                                                | RG-01, 02                    |
| A2 Trust boundaries   | Verify transport, Actor, resource, Action and source intent separately. IAM supplies eligibility decisions; source decides operations and disclosure.                                                       | RG-03                        |
| A3 Binding validity   | When a valid binding is required, check group, full resource kind and ID, Owner, ownership generation, enablement and presence. Handle delayed effects after unbinding, transfer, recreation and departure. | RG-01, 04, 05                |
| A4 Minimum capability | Check notification, check-in, text, attachments, media Q&A and formal writes separately. Never infer resource permissions from group membership.                                                            | RG-03, 04                    |
| A5 Evidence validity  | Recheck dependent derived results after unsend, expiration or revocation. Facts adopted by another domain follow handover contracts and are not deleted transitively.                                       | RG-05, 06                    |
| A6 Human decisions    | Models may suggest candidates and summaries. Only qualified reviewers decide items requiring human judgment. Explicit commands use existing source operations.                                              | RG-02, 03, 06                |
| A7 Redelivery safety  | The same valid intent adds at most one business effect. Reject identity conflicts; reauthorize on reread. Distinguish committed, rejected and unknown outcomes.                                             | RG-06, 07                    |
| A8 Platform boundary  | Adapters encapsulate platform details. Reuse models only where semantics match, preserving required channel identity and source limits. External calls remain outside retryable transactions.               | RG-08, root dependency rules |

<a id="五組候選-oracle-與-32-條驗收法則"></a>

## Five potential oracles and 32 acceptance laws

Follow the [Oracles exploration method](../../../development/workflow/codex.md#tanstack-oracles): derive independent expectations from source contracts and compare results, state, receipts and effects before and after handover with identical inputs. Pure functions verify only local decisions; transactions and redelivery use official entry points. Candidate law counts are neither test coverage nor pass rates; actual results require acceptance evidence.

<a id="b--綁定生命週期p0"></a>

### B — Binding lifecycle (P0)

Based on [binding model](../../../../src/contexts/communication/channel/domain/group-binding/resource-group.ts) and [time cases (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/domain/ownership/group-time.test.ts).

- B01 After disablement or departure, delayed events cannot add operations using the original binding.
- B02 Transfer to another Owner invalidates the old pairing.
- B03 Recreation with the same Owner and resource ID invalidates the old ownership generation.
- B04 When a unique target is required, neither zero nor multiple eligible targets may be selected arbitrarily.
- B05 Concurrently bind two eligible resources using the same lookup proof; exactly one succeeds. Reread both bindings and consumption state; retry by loser must still be rejected.
- B06 Lookup age in milliseconds: 0 and 599999 valid; negatives and 600000 or above rejected.

<a id="i--渠道能力與交互p0"></a>

### I — Channel capabilities and interaction (P0)

Based on [capability window](../../../../src/contexts/communication/channel/domain/group-binding/active-line-capability.ts) and [group acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-interaction.test.ts).

- I01 Reject if required capability is missing.
- I02 Event time must reach both binding and capability effectiveness. Test both chronological orders: one millisecond before the later time is rejected; equality passes time check.
- I03 Reject if any of three timestamps is NaN or positive/negative infinity.
- I04 Valid redelivery of the same destination and event ID, including response interruption after success, cannot repeat execution.
- I05 Enabling issue-closed alone grants no check-in-out, and vice versa.
- I06 Retries cannot rewrite committed success decisions. Departure or revocation cannot use those decisions to regain operation or read rights.

<a id="c--對話證據p0"></a>

### C — Conversation evidence (P0)

Based on [source and redelivery acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-conversation.test.ts).

- C01 Unauthorized text cannot become an eligible source.
- C02 After policy generation changes, old jobs cannot modify or disable new policy.
- C03 After any necessary source is unsent, its original evidence cannot confirm candidates.
- C04 Start inference, then unsend, then write back: stale output cannot revive the source.
- C05 Evidence awaiting parsing cannot bypass candidate review restrictions.
- C06 Text-only authorization cannot imply attachment download or media parsing rights.
- C07 Model restatement or cancellation of candidates cannot overwrite human terminal decisions.

<a id="d--候選決策p0"></a>

### D — Candidate decisions (P0)

Based on [review function](../../../../src/contexts/communication/channel/domain/conversation/review-candidates.ts). Fix one candidate and vary policy, revision and evidence independently.

- D01 If policy, version, evidence and permission remain valid, redelivery of the same terminal decision succeeds without a second write.
- D02 If the same qualified reviewer concurrently confirms and rejects the same to-do candidate version, at most one terminal state succeeds and the other conflicts. Reread candidate and Project task; redelivery after confirmation retains only one task, whereas rejection first creates no task. Non-designated policy reviewers cannot alter the decision.
- D03 Older versions cannot override newer versions; reread required.
- D04 Valid edits increment candidate revision and retain pending review. Missing required fields prevent commit.
- D05 Without valid supporting sources, redelivered confirmation cannot return a newly valid confirmation even if previously confirmed.
- D06 An old policy ID cannot modify current candidates.
- D07 Invalid or conflicting requests leave no business writes or success events. Valid human rejection is itself a decision to persist.

<a id="g--摘要與派送p1"></a>

### G — Digests and delivery (P1)

Based on [digest selection](../../../../src/contexts/communication/notification/domain/daily-digest/digest-items.ts) and [policy and delivery contract](../conversation/architecture.md).

- G01 Identify scheduled work by policy ID and UTC slot, advancing the cursor atomically. Subscription version separately checks eligibility; a version change must not recreate work for the same slot.
- G02 Cancellation, revocation or lease loss visible at pre-delivery checks blocks unsent work.
- G03 Reread eligible sources before commit and exclude invalid evidence.
- G04 Exclude completed items, including completion time 0. Calendar events are limited to the current day; to-dos and reminders include undated, current-day and overdue items.
- G05 UTC slot identity is fixed; choose day in current policy time zone, defaulting to UTC. Use 2026-12-14T16:00Z to verify Taipei is already on the next day.
- G06 If local processing is interrupted after provider acceptance, retry with the same retry key and fixed request within the valid window; check acceptance identity. Expire according to contract outside the window; no cross-system exactly-once guarantee or recall of accepted content.

<a id="衝突處理與相容性"></a>

## Conflict handling and compatibility

| Potentially confused designs            | Adoption criteria                                                                                                                                                                   |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Same Context and shared transaction     | Only shared invariants require joint commits. Retain individual aggregates, interaction receipts, policy snapshots and external acceptance boundaries.                              |
| Internal calls and public contracts     | Application coordinates binding and policy checks and obtains valid state in the same transaction. Each module updates only its own facts. Repository retains named read contracts. |
| Platform integration and authorization  | Do not add connection management, generic dispatch or platform modules without a concrete use case. Candidate handovers do not register as current direct dependencies.             |
| Existing result and current eligibility | Committed effects remain unique; rereads and new effects follow current eligibility. D01 cannot override D05 or D06; I04 cannot override B01.                                       |

[Group binding](../../../../src/contexts/communication/channel/contracts/operations/ownership/manage-group-binding.contract.ts) and [digest subscription](../../../../src/contexts/collaboration/repository/contracts/operations/digest-subscription/digest-subscription.contract.ts) retain eight existing operation IDs. Historical prefixes identify published contracts. Resolve new operations through the deciding source. HTTP paths, Webhook, collection and document keys, policy generation, binding revision and event identities retain original contracts; no data migration or dual writes.

On change, verify consumer and source responsibilities against the [current architecture](../../../development/architecture.md) and check rules with independent models and fault injection. Use Emulator for transactions, concurrency, redelivery and reread after rejection; verify actual platform delivery separately.

<a id="根集合與移交條件"></a>

## Root collections and handover conditions

[IAM](../../../../src/contexts/governance/iam/firestore-collections.json), [Resource](../../../../src/contexts/operations/resource/firestore-collections.json) and [Repository](../../../../src/contexts/collaboration/repository/firestore-collections.json) register data stewardship. [REG-01](../../../../src/contexts/responsibility-transfer.md) records the seven corrected mappings. Historical Adapter paths, document keys, operation IDs and transaction scopes remain unchanged.

| Collection                                         | Decision owner      | Handover or regression acceptance                                                                                                                                                                |
| -------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `lineGroupBindings`, `lineGroupBindingChanges`     | IAM.Account         | Commit settings and change history together. Recheck capability windows independently.                                                                                                           |
| `lineGroupLookups`, `lineGroupDepartures`          | IAM.Account         | Enforce one-time proof, ten-minute expiry and invalidation of older events on departure.                                                                                                         |
| `lineGroupInteractions`                            | Resource.Human      | Preserve the destination and event ID hash. A rejected or redirected interaction has a receipt without an attendance write. Concurrent replay and reply failure cannot repeat the source effect. |
| `lineConversations`, `lineConversationRevocations` | Resource.Intangible | Recheck generation and revocation before committing derived work.                                                                                                                                |
| `lineConversationEvidence`                         | Resource.Intangible | Isolate evidence by source and generation. Recheck unsend and expiry before disclosure.                                                                                                          |
| `lineConversationSpend`                            | Resource.Intangible | Isolate daily inference usage by Bot and group. Verify budget exhaustion independently of read access.                                                                                           |
| `linePersonalSessions`                             | Resource.Intangible | Check the intended private recipient before using session state.                                                                                                                                 |
| `scheduleCalendarEntries`                          | Resource.Intangible | Require a confirmed source and verify version on reschedule, reminder completion and unsend.                                                                                                     |
| `notificationThreads`, `repositorySubscriptions`   | Repository          | Recheck source visibility on read and delivery. A subscription grants no additional access.                                                                                                      |
