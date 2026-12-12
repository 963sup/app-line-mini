# LINE Messaging delivery lifecycle

- **MUST** Preserve destination and event ID as the joint intake deduplication scope; batch duplicates and platform replays cannot recreate accepted jobs.
- **MUST** Condition Inbox/Outbox claims, renewals and settlement on current job state and claim version. Expired or superseded jobs cannot start delivery or settle; recheck time on transaction retries.
- **MUST** Commit jointly required source changes and pending work in one transaction; call external APIs afterward. Transport jobs cannot own parallel business policies.
- **MUST** Respect Reply Token expiry and single-use semantics; do not substitute Push after expiry without source permission.
- **MUST** Reuse fixed Retry Keys for replayable delivery, bound to identical requests and recipients. Stop retries outside the provider replay window, on fingerprint mismatch or when history cannot be established.
- **MUST** Distinguish platform acceptance, rejection, expiry and unconfirmed outcomes; acceptance does not establish user receipt or reading.
- **MUST** Verify applicable replay, lease expiry, concurrent claims, transaction failure and unconfirmed outcomes when changing delivery mechanisms.
