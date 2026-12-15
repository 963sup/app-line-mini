# LINE Messaging delivery lifecycle

- **MUST** Preserve destination and event ID as the joint intake deduplication scope; batch duplicates and platform replays cannot recreate accepted jobs.
- **MUST** Condition Inbox/Outbox claims, renewals and settlement on current job state and claim version. Expired or superseded jobs cannot start delivery or settle; recheck time on transaction retries.
- **MUST** Commit jointly required source changes and pending work in one transaction; call external APIs afterward. Transport jobs cannot own parallel business policies.
- **MUST** Respect Reply Token expiry and single-use semantics; do not substitute Push after expiry without source permission.
- **MUST** Reuse fixed Retry Keys for replayable delivery, bound to identical requests and recipients. Stop retries outside the provider replay window, on fingerprint mismatch or when history cannot be established.
- **MUST** Distinguish platform acceptance, rejection, expiry and unconfirmed outcomes; acceptance does not establish user receipt or reading.
- **MUST** Verify applicable replay, lease expiry, concurrent claims, transaction failure and unconfirmed outcomes when changing delivery mechanisms.

- **MUST** Use the same LINE Retry Key acceptance proof for inline and durable push delivery: HTTP 409 with a nonempty accepted-request identifier. Preserve the provider window and safety margin; do not apply this rule to Reply Token or Service Message rotation.
- **MUST** Use a bounded read-only native media request when the installed SDK cannot express cancellation or a body deadline. Do not accept caller-supplied media URLs or retry writes by wrapping an uncancellable SDK promise.

- **MUST** Use the bounded native Messaging runtime client for active Webhook, worker, account verification and delivery. Accept the provider's 2xx or proven retry-key acceptance without parsing unused message response bodies; preserve only needed status/request evidence. The unbounded administrative Bot SDK factory is isolated to Rich Menu management and explicit administrative workflows, not runtime delivery.
- **MUST** Keep reply attempts within the original token lifetime. After a possible prior reply attempt, token rejection or expiry without positive acceptance proof is unconfirmed, not definite rejection; release stored reply credentials and never synthesize a Push fallback. A 409 without accepted-request evidence is unconfirmed.
