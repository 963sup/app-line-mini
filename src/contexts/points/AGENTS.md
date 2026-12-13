# Points

- **MUST** Use Enterprise as the new issuer. Organizations issue only under current affiliation generation, explicit delegation, valid Owner eligibility and their own roster. User accounts are unique by enterprise and UID.
- **MUST** Use enterpriseId + userId as the ledger consistency boundary. Verify Account, IAM, delegation, balance, receipt and original transaction in one transaction; append immutable Ledger entries and update Materialized Balance atomically. Use Cursor Pagination by account sequence. Legacy organization ledgers remain read-only with original keys.
- **MUST NOT** Modify or delete established transactions, mix points across enterprises, substitute client balances for ledgers or allow delegated organizations to read others' enterprise total balances and cross-organization transactions.
- **MUST** Verify full reversals, replay, mutation conflicts, nonnegative safe integers, revocation, reaffiliation and pagination.
- **MUST NOT** Infer currency, wages, physical presence, check-in or check-out, work completion or fulfillment facts from points.

## Financial collaboration

- **MUST** Remain the sole owner of issued Points balances and immutable transaction facts. Financial budget or approval records cannot create Points, replace ledger authorization, or confer entitlement to inspect another holder.
- **MUST** For budget-governed movements, use the admitted source operation and preserve its structured business-intent identity and transaction receipt. Enforce any activated budget constraint on every applicable execution path, including direct and replayed calls; never rely on the caller's assertion that approval or consumption occurred.
- **MUST NOT** Add a parallel Finance ledger, cash conversion, organization wallet or transfer semantics merely to represent allocations. The active issuer and holder model remains authoritative until a separately approved change.
