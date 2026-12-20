<a id="repository--delivery--群組派送資格--readme"></a>

# repository / delivery · Group delivery eligibility · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [line-group-issue-closed.ts](../../../application/repository-line-group-issue-closed.handler.ts), [group-notification-sources.ts](../../../application/repository-group-notification-sources.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Public unarchived source queues Issue closure notification → Binding still valid before sending or on retry?; Binding still valid before sending or on retry? (No) → Stop delivery; Binding still valid before sending or on retry? (Yes) → Source still public and unarchived?; Source still public and unarchived? (No) → Stop delivery; Source still public and unarchived? (Yes) → Recheck delivery eligibility.

[Responsibility boundary](#architecture) · [group-delivery.ts](../../../domain/repository-delivery-group-delivery.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-notifications.test.ts)

<a id="撤權與取消"></a>

### Revocation and cancellation

[Scheduling and pre-send checks](../../../application/repository-line-group-issue-closed.handler.ts) share IAM's effective capability window and determine recipient eligibility based on current Repository state. Enqueuing work grants no ongoing read access. [Integration cases (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-notifications.test.ts) cover stopping delivery after departure and deduplication on redelivery.
