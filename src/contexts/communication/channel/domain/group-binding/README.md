<a id="iam--ownership--group-evidence"></a>

# Group binding and presence evidence

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

The management list includes bindings matching current ownership and resource generation, including disabled bindings or records for groups the Bot has left. Consumers retrieve only still-valid bindings.

- Read bindings by resource → Ownership and generation match?; Ownership and generation match? (No) → Exclude record; Ownership and generation match? (Yes) → Query purpose.
- Query purpose (inspect) → List state, Bot presence, and configured capabilities; Query purpose (presence binding query) → Specified group, active, and Bot present?; Specified group, active, and Bot present? (No) → Exclude record.
- Specified group, active, and Bot present? (Yes) → Return binding.

Match ownership and generation against `ownerId` and `incarnation` respectively. Event handling still checks [capability effective time](#spec-對照案例) and source authorization.

[Management and lists](../../../application/channel-manage-line-group.command.ts) · [Binding read/write Port](../../../application/channel-group-binding-settings.out-port.ts) · [Presence query](../../../application/channel-find-present-group-binding.query.ts)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

[Operations and eligibility](../../../../governance/iam/ports.md) · [Model](../../../../governance/iam/model.md) · [Process](../../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Binding becomes effective before capability activation → Are current binding and capability still valid?; Are current binding and capability still valid? (No, including old events after unbinding) → Reject; Are current binding and capability still valid? (Yes) → Is the event earlier than either binding or capability activation?; Is the event earlier than either binding or capability activation? (Yes, including late events after reactivation) → Reject; Is the event earlier than either binding or capability activation? (No, including exactly the later of both times) → Pass time check, still verify source scope and eligibility.

[Charter: scope and delivery stage](../../../../governance/iam/CONTEXT.md) · [Responsibility boundary](#architecture) · [active-line-capability.ts](../../../domain/channel-group-binding-active-line-capability.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-interaction.test.ts)

<a id="設定與重綁"></a>

### Configuration and rebinding

The [configuration use case](../../../application/channel-manage-line-group.command.ts) `manageGroupSettings` first verifies management eligibility and resource generation in the current transaction, then obtains attendance and delivery eligibility from Workforce and Repository. Both entry points share one decision time. Do not adopt proof with missing valid check time, abnormal redemption state, or corrupted departure evidence. [Authorization and time tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/domain/ownership/group-time.test.ts)

After unbinding, the original proof cannot be redeemed again. Rechecking and rebinding use a new revision and capability window; previous events remain invalid even if delayed. [Binding transaction tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-interaction.test.ts) cover rollback, competition, simultaneous departure, unbinding and rebinding, and old events.
