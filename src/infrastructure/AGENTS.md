# infrastructure

- **MUST** Implement consumer Outbound Ports in Adapters and respect provider public contracts, data ownership and authorization. Validate external results; transmit only data needed for approved purposes. Determine retries by provider protocol and side-effect replay safety. [Technical responsibilities](README.md)
- **MUST** Inject named server polling jobs and stop signals from Bootstrap; execute sequentially and let current work finish. Source delivery mechanisms own leases, replay and completion confirmation. [Execution entry](execution/poll.server.ts)

## Shared infrastructure boundaries

- **MUST** Share SDK Clients, HTTP, persistence, transactions, messaging and reliable delivery by identical technical responsibility and existing actual consumers. Place Adapters by technology provider and consumer Port; preserve source contracts and ownership.
- **MUST NOT** Merge different business intents, redefine domain models or policies, bypass source authorization or replace named source Operations with technical dispatch for reuse.
- **MUST** Verify runtime, external results, failure/replay, transactions and side effects per [technical responsibilities](README.md) and applicable child rules.

## Adapter and consistency responsibilities

- **MUST** Implement observable persistence, isolation, error and idempotency semantics per consumer Ports and source ownership. Keep concrete DB and SDKs in technical Adapters; execute native transactions in corresponding Integrations.
- **MUST** Preserve original business intent identity across replayable transactions and delivery; execute external effects only after the safe commit boundary.
- **MUST** Prove equivalent observable outcomes when replacing Adapters through applicable contract, concurrency, rejection and rollback cases. Caches and projections cannot replace source authority.
