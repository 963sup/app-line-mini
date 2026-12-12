# bootstrap

- **MAY** Reuse stateless SDK Clients.
- **MUST** Limit Principal, TransactionScope and processing state to the current request or callback; subscribers take over reliable delivery after commit. [Transactions and wiring](README.md)
- **MUST** Use required or optional Core subject matching per existing request contracts; named use cases determine source eligibility and rejection semantics.

## Operation and dependency composition

- **MUST** Compose use cases, Ports, trusted Principals, transactions and event subscriptions by named source Operation. Different entry points for the same intent reuse the source use case and applicable commit boundary.
- **MUST** Share named dependency providers and stateless Adapters under identical technical semantics and lifecycle; delegate stepwise or deferred effects to named workflows or events.
- **MUST NOT** Define business policies, transitions, any Firestore collection/document reads or writes, generic cross-context business dispatch, or mix identities and transactions from different requests for dependency reuse.
- **MUST** Verify official entry points, source eligibility, transactions and event outcomes per [wiring and consistency](README.md).
- **MUST** Limit cross-context injection to required named source capabilities; preserve source authorization, transaction scope, event and failure semantics. Static acyclicity cannot replace runtime verification.

## Transaction composition and dependency inversion

- **MUST** Bootstrap only selects concrete Adapters and injects trusted Principals, public source capabilities and technology-neutral Unit of Work; compose a shared Transaction Scope per named use-case invariants. Providers may select SDK Clients or Adapter factories but cannot pass concrete Clients or native Transactions into Contexts.
- **MUST** For new or refactored transaction entry points, let shared Infrastructure/Integration executors create, commit and close transactions. Bootstrap cannot call native `runTransaction`, open nested transactions or implement rollback/retry policies. Establish missing Core contracts and concrete Adapters before wiring.
- **MUST** Inject the same opaque TransactionScope into source capabilities for strongly consistent cross-context wiring; never mix handles from different databases or attempts.
- **MUST NOT** Conceal source responsibilities through generic DI containers, service locators, CRUD repositories or extra transaction frameworks; compose through named dependency providers.
