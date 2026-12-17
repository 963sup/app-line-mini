# infrastructure

- **MUST** Keep native transaction creation, retry, commit and abort in the shared executor. Persistence adapters resolve only live scopes. Integration adapters map provider effects and preserve uncertain outcomes.

- **MUST** Separate driving and driven responsibilities even within one provider. Implement consumer Outbound Ports with source and provider contracts, ownership and authorization intact. Validate external results and disclose only approved minimum data. Map technical failures to contract outcomes. Retry only under provider protocol and safe replay.
- **MUST** Inject named server polling jobs and stop signals from Bootstrap; execute sequentially and let current work finish. Source delivery mechanisms own leases, replay and completion confirmation. [Polling lifecycle](README.md#architecture-輪詢生命週期)

## Shared infrastructure boundaries

- **MUST** Share SDK Clients, HTTP, persistence, transactions, messaging and reliable delivery by identical technical responsibility and existing actual consumers. Apply the [unique placement criteria](README.md#唯一判定原則) to choose the owner and dependency direction.
- **MUST NOT** Merge different business intents, redefine domain models or policies, bypass source authorization or replace named source Operations with technical dispatch for reuse.
- **MUST** Verify runtime, external results, failure/replay, transactions and side effects per [technical responsibilities](README.md) and applicable child rules.

## Adapter and consistency responsibilities

- **MUST** Implement observable persistence, isolation, error and idempotency semantics per consumer Ports and source ownership. Keep concrete DB and SDKs in technical Adapters; execute native transactions in corresponding Integrations.
- **MUST** Preserve original business intent identity across replayable transactions and delivery; execute external effects only after the safe commit boundary.
- **MUST** Prove equivalent observable outcomes when replacing Adapters through applicable contract, concurrency, rejection and rollback cases. Caches and projections cannot replace source authority.
