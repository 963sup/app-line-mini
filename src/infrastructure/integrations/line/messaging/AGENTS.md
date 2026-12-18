# LINE Messaging delivery lifecycle

- **MUST** Prevent batch duplicates and platform replays from recreating accepted jobs under the Webhook deduplication key.
- **MUST** Condition Inbox/Outbox claims, renewals and settlement on current job state and claim version. Expired or superseded jobs cannot start delivery or settle; recheck time on transaction retries.
- **MUST** Commit jointly required source changes and pending work in one transaction; call external APIs afterward. Transport jobs cannot own parallel business policies.
- **MUST** Use Reply Tokens once within their original lifetime. After a possible prior attempt, treat rejection or expiry without positive acceptance proof as unconfirmed. Release stored reply credentials and never synthesize a Push fallback. Push substitution after expiry requires source permission and cannot override this prohibition. A 409 without accepted-request evidence is unconfirmed.
- **MUST** For replayable delivery, reuse fixed Retry Keys bound to identical requests and recipients. Stop retries outside the provider window, on fingerprint mismatch or when history cannot be established. Preserve the safety margin. For inline and durable Push, require HTTP 409 with a nonempty accepted-request identifier as proof of Retry Key acceptance. The Retry Key rule does not apply to Reply Token or Service Message rotation.
- **MUST** Distinguish platform acceptance, rejection, expiry and unconfirmed delivery outcomes. Acceptance proves neither user receipt nor reading.
- **MUST** Verify applicable replay, lease expiry, concurrent claims, transaction failure and unconfirmed outcomes when changing delivery mechanisms.

- **MUST** Use a bounded read-only native media request when the installed SDK cannot express cancellation or a body deadline. Do not accept caller-supplied media URLs or retry writes by wrapping an uncancellable SDK promise.

- **MUST** Use the bounded native Messaging runtime client for active Webhook, worker, account verification and delivery. Accept the provider's 2xx or proven retry-key acceptance without parsing unused message response bodies; preserve only needed status/request evidence. The unbounded administrative Bot SDK factory is isolated to Rich Menu management and explicit administrative workflows, not runtime delivery.
- **MUST** Keep event selection synchronous and free of command execution, server dependencies, storage and network calls. Persist queued work before executing inline commands. Resolve private operations only within user conversations.
