<a id="repository--subscription--儲存庫關注--readme"></a>

# Notification / subscription · Repository watching · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-watch.ts](../../../application/notification-manage-watch.command.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

Verify event windows for unwatching and watching again.

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Watch policy and notification thread read state are independent → Watch again at t2 after unwatching; Watch again at t2 after unwatching (event before t2) → No backfill delivery; Watch again at t2 after unwatching (event exactly t2) → Determine by event type and current eligibility; Watch again at t2 after unwatching (replay same policy) → Preserve since = t2.

[Responsibility boundary](#architecture) · [repository-watch.ts](../../../domain/notification-subscription-repository-watch.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/subscription.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Verify existing read state after unwatching, including operation and test paths.
