<a id="iam--reminder--個人期限提醒--readme"></a>

# Notification / reminder · Personal deadline reminders · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-source-reminder.ts](../../../application/notification-manage-source-reminder.command.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Recheck source for UTC deadline reminder (rerun original date after deadline moves to next day) → Do not create old-date receipt; Recheck source for UTC deadline reminder (source closed or access revoked) → Stop delivery; Recheck source for UTC deadline reminder (same-day replay) → Preserve read state.

[Responsibility boundary](#architecture) · [source-reminder.ts](../../../domain/notification-reminder-source-reminder.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/source-reminder.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Reevaluate reminders after a source deadline changes, including operation and test paths.
