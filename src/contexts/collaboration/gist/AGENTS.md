# Gist decision authority

- **MUST** The per-user library owns publication, visibility, capacity and revision. Identity and profile existence come from the current account.
- **MUST NOT** infer eligibility from an identifier, a cached projection or an old receipt.
- **SHOULD** Exercise stale intent, conflicting writes and replay. Reject stale edit or delete, missing records and a thirty-first creation. A full library still accepts deletion.
