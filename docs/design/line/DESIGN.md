<a id="line-群組責任與驗收"></a>

# LINE group module design and responsibilities

Start with the decision that can fail. A valid group binding identifies a possible scope. It does not authorize message collection, prove attendance or guarantee delivery.

| Decision                                             | Authority                                                                      | Evidence of success                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Which identity, binding and capability window apply? | [IAM.Account](../../domain/iam.model.md#scope)                         | Current identity, presence, binding revision and applicable time window           |
| Which participation target is eligible?              | [Resource.Human](../../domain/resource.invariants.md#ports)                   | Interaction outcome for the destination and event. An app link is only a handoff. |
| Can a message be used for this purpose?              | [Channel.Conversation](../../domain/channel.model.md#model) | Valid policy generation, authorized evidence and source version                   |
| Can a collaboration result be recorded or disclosed? | [Repository](../../domain/repository.model.md#scope)                   | Accepted Activity, publication or delivery decision under current source access   |
| Can a confirmed suggestion become work?              | [Project](../../domain/project.invariants.md#ports)                           | Accepted task under the destination contract                                      |

Apply [Domain Map](../../../src/contexts/domain-map.md) RG-01 through RG-08. The laws below define acceptance. Source contracts determine authorization.

<a id="模組與串接"></a>

## Modules and integration

Channel.Conversation shares policy snapshots, filters authorized unresolved items by time zone and limits each enqueue batch.

- `conversation` manages policies, sources, candidates, human decisions and versions.
- `confirmed-item` derives the Tools view from effective items and maintains confirmed conversation dates and reminders.
- `daily-digest` decides subscriptions and schedules; subscriptions and cursors belong to policy generations.

Routes receive [Webhook](../../../src/bootstrap/operations/line-messaging/line-messaging-line-webhook.server.ts); Bootstrap wires use cases, transactions and Adapters, preserving each commit boundary. Infrastructure handles LINE signature verification and parsing and OpenAI calls. Application obtains facts through named Ports and coordinates them; Domain handles pure rules only. Provide public contracts according to consumers without generic dispatchers.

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

[Group interaction transaction](SPEC.md) · [Source policy](SECURITY.md) · [Conversation transaction](ARCHITECTURE.md) · [Repository notifications](../../domain/repository.model.md#scope). Group notifications and conversational direct-message summaries retain separate contracts.

**Wired to-do handover.** When a policy reviewer [confirms a to-do candidate](../../../src/contexts/communication/application/channel-prepare-conversation-operation.command.ts), Conversation checks version and evidence and calls a named Project operation via [Bootstrap](../../../src/bootstrap/operations/line-messaging/line-messaging-conversation-tools.server.ts). Project decides task adoption in the same transaction as conversation confirmation. New types require approval of both contracts.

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

See [acceptance cases](TESTING.md) for the observable outcomes of these decisions.

<a id="衝突處理與相容性"></a>

## Conflict handling and compatibility

| Potentially confused designs            | Adoption criteria                                                                                                                                                                   |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Same Context and shared transaction     | Only shared invariants require joint commits. Retain individual aggregates, interaction receipts, policy snapshots and external acceptance boundaries.                              |
| Internal calls and public contracts     | Application coordinates binding and policy checks and obtains valid state in the same transaction. Each module updates only its own facts. Repository retains named read contracts. |
| Platform integration and authorization  | Do not add connection management, generic dispatch or platform modules without a concrete use case. Candidate handovers do not register as current direct dependencies.             |
| Existing result and current eligibility | Committed effects remain unique; rereads and new effects follow current eligibility. D01 cannot override D05 or D06; I04 cannot override B01.                                       |

[Group binding](../../../src/contexts/communication/contracts/channel-ownership-manage-group-binding.contract.ts) and [digest subscription](../../../src/contexts/communication/contracts/notification-digest-subscription-digest-subscription.contract.ts) retain eight existing operation IDs. Historical prefixes identify published contracts. Resolve new operations through the deciding source. HTTP paths, Webhook, collection and document keys, policy generation, binding revision and event identities retain original contracts; no data migration or dual writes.

On change, verify consumer and source responsibilities against the [current architecture](../../development/architecture.md) and check rules with independent models and fault injection. Use Emulator for transactions, concurrency, redelivery and reread after rejection; verify actual platform delivery separately.

<a id="根集合與移交條件"></a>

## Root collections and handover conditions

[IAM](../../../src/contexts/collections.json), [Resource](../../../src/contexts/collections.json) and [Repository](../../../src/contexts/collections.json) register data stewardship. [REG-01](../../../src/contexts/responsibility-transfer.md) records the seven corrected mappings. Historical Adapter paths, document keys, operation IDs and transaction scopes remain unchanged.

| Collection                                         | Decision owner      | Handover or regression acceptance                                                                                                                                                                |
| -------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `lineGroupBindings`, `lineGroupBindingChanges`     | IAM.Account         | Commit settings and change history together. Recheck capability windows independently.                                                                                                           |
| `lineGroupLookups`, `lineGroupDepartures`          | IAM.Account         | Enforce one-time proof, ten-minute expiry and invalidation of older events on departure.                                                                                                         |
| `lineGroupInteractions`                            | Channel              | Preserve the destination and event ID hash. A rejected or redirected interaction has a receipt without an attendance write. Concurrent replay and reply failure cannot repeat the source effect. |
| `lineConversations`, `lineConversationRevocations` | Channel.Conversation | Recheck generation and revocation before committing derived work.                                                                                                                                |
| `lineConversationEvidence`                         | Channel.Conversation | Isolate evidence by source and generation. Recheck unsend and expiry before disclosure.                                                                                                          |
| `lineConversationSpend`                            | Channel.Conversation | Isolate daily inference usage by Bot and group. Verify budget exhaustion independently of read access.                                                                                           |
| `linePersonalSessions`                             | Channel             | Check the intended private recipient before using session state.                                                                                                                                 |
| `scheduleCalendarEntries`                          | Channel.Conversation | Require a confirmed source and verify version on reschedule, reminder completion and unsend.                                                                                                     |
| `notificationThreads`, `repositorySubscriptions`   | Repository          | Recheck source visibility on read and delivery. A subscription grants no additional access.                                                                                                      |
