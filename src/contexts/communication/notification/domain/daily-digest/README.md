<a id="repository--daily-digest--每日摘要--readme"></a>

# Notification / daily-digest · Daily digest · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [prepare-conversation-operation.ts](../../../channel/application/commands/conversation-services/conversation/prepare-conversation-operation.ts), [scheduled-digest.ts](../../../channel/application/commands/conversation-services/conversation/scheduled-digest.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

- Policy holder → Digest policy: Subscribe at UTC 03:00, policy effective beyond the next day's window
- Digest policy → Scheduler: First schedule is next day at UTC 03:00
- When applicable: Replay with matching settings and version one behind
  - Policy holder → Digest policy: Replay settings
  - Digest policy → Policy holder: Success, no new write
- Policy holder → Digest policy: Cancel and clear subscription
- Scheduler → Digest policy: Recheck before due time
- Digest policy → Scheduler: Stop delivery without guaranteeing retrieval of sent digests

[Responsibility boundary](#architecture) · [digest-subscription.ts](digest-subscription.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/conversation/digest-subscription.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Check the next digest window after unsubscribing, including operation and test paths.
