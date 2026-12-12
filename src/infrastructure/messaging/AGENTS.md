# messaging

- **MUST** Reconcile by stable event ID and consumer scope; distinguish platform acceptance, business completion and unconfirmed outcomes. Bound batches and concurrency by recoverability, current authorization and actual load.
- **MUST NOT** Let a previous lease holder commit after lease expiry.
- **MUST** For new external projection consumers, verify replay, out-of-order delivery, external writes awaiting confirmation and failure reconciliation per [projection and reliable delivery](../../../docs/design/global-resource-views.md#投影與可靠投遞).
- **MUST NOT** Perform external I/O inside automatically replayable transaction callbacks.
