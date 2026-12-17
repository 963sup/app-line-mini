# bootstrap

## Transaction composition and dependency inversion

- **MUST** Select concrete Adapters, SDK clients and factories. Inject trusted Principals, public capabilities and technology-neutral Unit of Work. Pass opaque TransactionScope to Adapters. [Hexagonal boundary](../../docs/development/architecture.md#bridgeinbound-port-與-outbound-port)
- **MUST NOT** Parse provider events, orchestrate use-case steps, decide authorization or acquire native transaction handles through imports, aliases, re-exports, inferred callback parameters or provider results. Pass only the current opaque TransactionScope to participating capabilities.
- **MUST** For new or refactored transaction entry points, let shared Infrastructure/Integration executors create, commit and close transactions. Bootstrap cannot call native `runTransaction`, open nested transactions or implement rollback/retry policies. Establish missing Core contracts and concrete Adapters before wiring.
- **MUST** Inject the shared scope into source capabilities for strongly consistent cross-context wiring. Never mix handles from different databases or attempts.
- **MUST NOT** Conceal source responsibilities through generic DI containers, service locators, CRUD repositories or extra transaction frameworks; compose through named dependency providers.

## Request lifecycle

- **MAY** Reuse stateless SDK Clients.
- **MUST** Limit Principal, TransactionScope and processing state to the current request or callback; subscribers take over reliable delivery after commit.
- **MUST** Use required or optional Core subject matching per existing request contracts; named use cases determine source eligibility and rejection semantics.

## Operation and dependency composition

- **MUST** Compose use cases, Ports, trusted Principals, transactions and event subscriptions by named source Operation. Different entry points for the same intent reuse the source use case and applicable commit boundary. Official entries also share the applicable transaction scope.
- **MUST** Share named dependency providers and stateless Adapters under identical technical semantics and lifecycle; delegate stepwise or deferred effects to named workflows or events.
- **MUST NOT** Define business policies, transitions, any Firestore collection/document reads or writes, generic cross-context business dispatch, or mix identities and transactions from different requests for dependency reuse.
- **MUST** Verify official entry points, source eligibility, transactions and event outcomes per [wiring and consistency](README.md).
- **MUST** Limit cross-context injection to required named source capabilities; preserve source authorization, transaction scope, event and failure semantics. Static acyclicity cannot replace runtime verification.
