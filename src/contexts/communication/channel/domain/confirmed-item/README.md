<a id="repository--confirmed-item--確認事項--readme"></a>

# Channel / confirmed-item · Confirmed items · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Follow-up operations on confirmed items first verify policy manager, policy ID, source type, item ID, and source version. The diagram lists operations accepted by each destination use case after checks pass.

- Reschedule → Project Todo; Reschedule → Content events and reminders; Close → Project Todo.
- Close (reminders only) → Content events and reminders; Cancel → Content events and reminders; Submit expense receipt → Finance expense claim.
- Withdraw → Content announcement.

Return `conflict` if operation and item type do not match. Destination use case determines permissions and transition in the same transaction. Rescheduling passes expected date, checked separately from [source version](../../../../collaboration/repository/model.md#交談證據與後續效果).

[Events and reminders](../../application/commands/conversation-services/conversation/manage-calendar-entry.ts) · [Destination operation conversion](../../application/commands/conversation-services/conversation/operate-confirmed-tool.ts) · [Source and intent checks](../../application/commands/conversation-services/conversation/prepare-conversation-operation.ts)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="spec-驗收案例"></a>

<a id="驗收案例"></a>

### Verification cases

Verify correspondence between confirmation date and original evidence.

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Adopt an event whose date is null (specify valid calendar date) → Save selected date without expanding it into a UTC start/end interval; Save selected date without UTC interval (same-date replay) → Preserve selected date without UTC interval; Save selected date without UTC interval (reschedule with stale expectedDate) → Reject, retain original date.

[Responsibility boundary](#architecture) · [calendar-entry.ts](calendar-entry.ts) · [Calendar use case](../../application/commands/conversation-services/conversation/manage-calendar-entry.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Verify correspondence between confirmation date and original evidence, including operation and test paths.
