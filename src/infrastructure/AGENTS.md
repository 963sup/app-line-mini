# infrastructure

- **MUST** Persistence adapters resolve only live scopes; native retry, commit and abort remain with the shared executor.

- **MUST** Separate driving and driven responsibilities even within one provider. For outbound external services, implement the provider protocol and classify technical failures per the [provider boundary table](README.md#outbound-provider-boundary). Preserve consumer-owned persistence and delivery contracts. Validate external results and disclose only approved minimum data. Retry only under provider protocol and safe replay.

## Shared infrastructure boundaries

- **MUST** Share SDK Clients, HTTP, persistence, transactions, messaging and reliable delivery by identical technical responsibility and existing actual consumers. Apply the [unique placement criteria](README.md#唯一判定原則) to choose the owner and dependency direction.
- **MUST NOT** Merge different business intents, redefine domain models or policies, bypass source authorization or replace named source Operations with technical dispatch for reuse.
- **MUST** Verify runtime, external results, failure/replay, transactions and side effects per [technical responsibilities](README.md) and applicable child rules.

## Adapter and consistency responsibilities

- **MUST** Implement observable persistence, isolation, error and idempotency semantics per consumer Ports and source ownership. Keep concrete DB and SDKs in technical Adapters.
- **MUST** Preserve original business intent identity across replayable transactions and delivery; execute external effects only after the safe commit boundary.
- **MUST** For Adapter replacement, prove observable equivalence including concurrency and rollback; caches and projections grant no source authority.

## Placement and evidence

- **MUST** Before adding a module, identify its real caller, owning Context, consumer Port or named technical entry, trust boundary and observable failure. Apply the [placement and verification matrix](README.md#infrastructure-standard) to production, type-only and re-export dependencies.
- **MUST** Choose one existing owner for each decision. Keep source invariants, eligibility, adoption and business budgets with the owning Context. Keep business translation at the outbound adapter and composition in Bootstrap.
- **MUST NOT** Introduce a root implementation, generic gateway, forwarding layer or parallel path solely for naming symmetry or hypothetical reuse.
- **MUST NOT** Create index.ts, index.server.ts, index.browser.ts or replacement forwarding modules anywhere under src/infrastructure.
- **MUST** Import the defining runtime module by name. Keep server credentials and native handles outside browser graphs and consumer contracts. Verify alias, dynamic import and re-export paths when changing an entry.
- **MUST** Update the owning matrix, consumers, mechanical guard and evidence together for a changed boundary. Exercise a rejected edge and an allowed edge. A legacy dependency grants no permission to add another.
