# Points

- **MUST** Use Enterprise as the new issuer. Organizations issue only under current affiliation generation, explicit delegation, valid Owner eligibility and their own roster. User accounts are unique by enterprise and UID.
- **MUST** Use enterpriseId + userId as the ledger consistency boundary. Verify Account, IAM, delegation, balance, receipt and original transaction in one transaction; append immutable Ledger entries and update Materialized Balance atomically. Use Cursor Pagination by account sequence. Legacy organization ledgers remain read-only with original keys.
- **MUST NOT** Modify or delete established transactions, mix points across enterprises, substitute client balances for ledgers or allow delegated organizations to read others' enterprise total balances and cross-organization transactions.
- **MUST** Verify full reversals, replay, mutation conflicts, nonnegative safe integers, revocation, reaffiliation and pagination.
- **MUST NOT** Infer currency, wages, attendance, work completion or fulfillment facts from points.
