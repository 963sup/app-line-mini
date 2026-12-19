<a id="line-群組訊息治理契約"></a>

# LINE group message governance contract

[Current architecture · LINE integration and runtime constraints](../../../development/architecture.md#line-整合與執行環境約束)

This document defines group message governance and the minimal summary loop. Conversation is disabled by default. Delivered features include manual administrator configuration, limited text collection, separately authorized media parsing and candidate review, incremental summaries, authorized queries and group-triggered direct messages. Receipt of a Webhook message merely means the platform provided input.

The summary model processes data outside transactions; the use case revalidates before commit. After source unsend, previously generated results cannot be published directly.

<a id="責任與授權"></a>

## Responsibilities and authorization

| Boundary                                                                       | Responsibility                                                                                                                                                           |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| IAM.Account                                                                    | Maintain group bindings, presence and resource generation.                                                                                                               |
| [Resource.Intangible](../../../../src/contexts/operations/resource/CONTEXT.md#群聊與證據) | Own collection policy, notice and purpose authorization, and the lifecycle of messages, candidates, reviews and summaries.                                               |
| Account/IAM and source Context                                                 | Verify actor, management rights, resource ownership and authorization for processing, reading and revocation. Group membership grants no platform resource permission.   |
| LINE Infrastructure                                                            | Verify signatures, extract platform message IDs and events, and translate protocols. Resource.Intangible decides whether messages may be stored or processed downstream. |
| Bootstrap                                                                      | Inject authorization, policies and persistence dependencies; preserve cross-use-case transactions and observable outcomes.                                               |
| Repository                                                                     | Use authorized results for notification purposes and maintain delivery policies and recipient state.                                                                     |

<a id="收集排除與保存"></a>

## Collection, exclusion and retention

- **MUST** Disable by default. Enable only with traceable administrative authorization, member notice, group and resource scope, permitted purposes, collection criteria and a limited retention period. Do not backfill content before policy effectiveness. Binding and capability switches alone cannot authorize content collection.
- **MUST** Check valid policy separately for new messages, edits and redeliveries. Exclude content if policy is absent, revoked or expired; source, type, content or purpose is ineligible; or required notice and authorization evidence cannot be established. Rejected content must not enter application persistence, derived indexes or ordinary logs.
- **MUST** Retain only fields and versions needed for permitted purposes and associate data with policy version, purpose, scope and expiry. Processing, reading, exporting and downstream uses follow current policy and IAM permissions. Authorization cannot be borrowed across groups, resources or purposes.
- **MUST** Stop collection on unbinding, policy revocation or loss of authorization, immediately prevent affected content from being read or processed, then purge according to policy. Revalidate schedules, caches and existing visibility results.

<a id="生命週期"></a>

## Lifecycle

The following shows how [current text collection](../../../../src/contexts/communication/channel/domain/conversation/conversation.ts) handles one message ID under the same valid policy. Only events passing time checks are shown. If original text already exists, an edit must be later than the stored version. Unsend can arrive before the original message.

<a id="diagram-01"></a>

```mermaid
stateDiagram-v2
    state "Not collected" as Empty
    state "Collected" as Kept
    state "Removed message ID recorded" as Removed
    [*] --> Empty
    Empty --> Kept : New message eligible and capacity available
    Empty --> Removed : Unsend arrives first or edit has no original
    Kept --> Kept : Eligible edit replaces previous version
    Kept --> Removed : Unsend or ineligible after editing
    Removed --> Removed : Ignore late events and redelivery for same ID
```

If recording another removal identifier would exceed 500 entries, the system expires the policy immediately and clears messages and summaries. [Capacity and retention](../conversation/architecture.md#群組快照容量與競爭) · [Unsend-first case (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/conversation/conversation.test.ts)

The following rules cover all governed content.

- **MUST** Identify content by platform, destination, group and message ID; deduplicate by platform event ID. Use determinable source order or versions for late events. Retain confirmed terminal states when information is insufficient.
- **MUST** Apply edits only to content and versions still allowed by policy. If an edit becomes ineligible, stop using old content and clean it up through the deletion process.
- **MUST** Apply unsend, business deletion and expiry immediately at the visibility boundary. Purge or block affected content, reconstructable derived data and pending work according to policy; cleanup must be retryable. A minimal content-free deletion marker may prevent restoration on redelivery, and has its own retention limit.
- **MUST** Retain minimal facts sufficient to audit changes, revocation and deletion, including actor, time, policy version and processing outcome. Audit data must not include extra copies of message bodies for reconstructing chat content.

<a id="驗收"></a>

## Acceptance

Architecture checks should verify Adapter dependency direction, authoritative collection ownership and public contracts. Use signature-verified test events and isolated data to verify default rejection, collection after authorization and notice, policy exclusion, cross-resource isolation, edits, unsend preceding original messages, redelivery and concurrency, revocation, unbinding, expiry cleanup and derived data invalidation. Every case must check persistence and read results; real-device acceptance separately confirms actual platform event fields and ordering.

[Current group interactions](interaction.md) · [LINE Webhook event specification](https://developers.line.biz/en/reference/messaging-api/#webhook-event-objects)

[Minimal loop, API and test guide](../../../development/integrations/line/conversation/README.md)

[Group conversation transaction design](../conversation/architecture.md)

Media policy must explicitly list purposes permitting downloads and model transmission, and disclose viewers and retention periods for transcripts, OCR and candidates. Revocation prevents further processing and result commits of already-sent requests; content already received by external providers is governed by their contracts and retention settings. [Media source transactions and retention](../conversation/architecture.md#媒體來源的交易與保存)
