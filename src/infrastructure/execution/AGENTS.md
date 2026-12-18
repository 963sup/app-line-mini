# Execution

- **MUST** Accept named jobs and a stop signal from server Bootstrap. Serialize polling iterations, release idle waits on stop and finish the in-flight iteration before exit. Verify pre-abort, idle cancellation, busy cancellation, and rejection without implicit retry.
- **MUST NOT** Resolve a Context, provider, credential or database here. Keep eligibility, leases, replay and completion decisions at the owning source or delivery mechanism. Independent jobs inside one sweep retain their own commit boundaries.
