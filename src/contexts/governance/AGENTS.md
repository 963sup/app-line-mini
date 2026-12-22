# Governance · L2

- **MUST** Follow ADR-0010. IAM resolves principals, scoped roles and invitation validity. Organization governs accounts, membership, direct ownership, structure and names. The source accepts or refuses its own change.
- **MUST** Bind each decision to the actual source identity, revision and generation. Recheck the facts in the committing attempt. Keep invitation redemption, the source change and its outcome atomic.
- **MUST NOT** Grant access from a session, projected directory, membership marker, invitation preview or matching version in a different account. Keep language choice in [Preference](../platform/AGENTS.md) and delivery consent in Notification.
- **SHOULD** Change one fact at a time. Remove a roster entry while preserving an independent grant, replace the source at the same revision and replay a stale invitation after revocation.
- **MUST** For every Governance review assignment, bind the intent to a current, reviewed entry scenario and an applicable decision Law. Match protocols by intent even when no operation ID exists. Keep the reviewer separate from the deciding module and the storage custodian.
- **MUST NOT** Infer complete branch coverage from current evidence. Record remaining limits under ADR-0008.

## Identity adapters

- **MUST** Limit shared authentication to simultaneous verification of the same Request, credentials and verifier. Recheck Origin and source authorization for every invocation. Discard failed and completed reads.
- **MUST** Check MINI App token audience on the server. Treat LINE and Telegram identity evidence as input to the owning operation.
