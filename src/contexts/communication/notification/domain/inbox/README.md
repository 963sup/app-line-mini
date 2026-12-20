<a id="repository--inbox--協作收件匣--readme"></a>

# Notification / inbox · Collaboration inbox · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

`receiveCollaboration` handles one page at a time. Arrows show where the cursor goes after a stage is exhausted.

- Collaboration event (issue.edited or issue.assigned) → watchers: Repository-level watchers; Collaboration event (other) → direct: direct candidates, up to 20 per page; direct: direct candidates, up to 20 per page → participants: existing participants.
- participants: existing participants → subscribed: resource subscribers; subscribed: resource subscribers → watchers: Repository-level watchers; watchers: Repository-level watchers → No next-page cursor.

Participant and resource subscription stages of `*.created` pass through an empty page, avoiding counting later activity in creation events. Deduplicate recipients per page, exclude actor and explicit exclusions, reauthorize each reader, and write only changed notification threads. New Issue mentions have a separate entry point.

[Personal flags](../../../application/notification-set-notice-state.command.ts) · [Collaboration event pagination](../../../../collaboration/application/repository-receive-collaboration.handler.ts) · [New Issue mentions](../../../../collaboration/application/repository-receive-issue-mention.handler.ts)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

Verify read state of different recipients' notification threads for the same event.

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Same source event creates separate notifications for A and B (only A marks read) → A read, B unread; A read, B unread (same-version replay) → Do not repeat effects; both states unchanged; Same source event creates separate notifications for A and B (update event) → Verify each recipient's subscription status separately.

[Responsibility boundary](#architecture) · [thread.ts](../../../domain/notification-inbox-thread.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/notification-inbox.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Verify read state separately for two recipients of the same notification thread, including operation and test paths.
