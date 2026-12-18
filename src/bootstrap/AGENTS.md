# bootstrap

## Transaction composition and dependency inversion

- **MUST** Inject outbound provider functions through the named provider entry when one is defined. Keep task instructions, codecs and failure translation with their respective owners.
- **MUST** Select concrete Adapters, SDK clients and factories. Inject trusted Principals, public capabilities and technology-neutral Unit of Work. Pass opaque TransactionScope to Adapters. [Hexagonal boundary](../../docs/development/architecture.md#bridgeinbound-port-與-outbound-port)
- **MUST NOT** Parse provider events, execute Domain code, orchestrate steps, decide permissions or handle native transactions. This includes re-exports, nested handles, typed callbacks in any argument position and deferred providers. Inject named capabilities. Resolve the source decision inside its use case. [Semantic checks](../../docs/development/verification/ast.md)
- **MUST** Bind the shared executor to named source Ports. Leave transaction creation, retry and rollback to Infrastructure. Never nest transactions.
- **MUST** Inject the shared scope into source capabilities for strongly consistent cross-context wiring. Never mix handles from different databases or attempts.
- **MUST NOT** Conceal source responsibilities through generic DI containers, service locators, CRUD repositories or extra transaction frameworks; compose through named dependency providers.

## Request lifecycle

- **MAY** Reuse stateless SDK Clients.
- **MUST** Limit Principal, TransactionScope and processing state to the current request or callback; subscribers take over reliable delivery after commit.
- **MUST** Use required or optional Core subject matching per existing request contracts; named use cases determine source eligibility and rejection semantics.

## Operation and dependency composition

- **MUST** Reuse the same source use case and commit boundary for equivalent intents. Bind event subscriptions by named Operation.
- **MUST** Share named dependency providers and stateless Adapters under identical technical semantics and lifecycle; delegate stepwise or deferred effects to named workflows or events.
- **MUST NOT** Define business policies, transitions, any Firestore collection/document reads or writes, generic cross-context business dispatch, or mix identities and transactions from different requests for dependency reuse.
- **MUST** Verify official entry points, source eligibility, transactions and event outcomes per [wiring and consistency](README.md).
- **MUST** Limit cross-context injection to required named source capabilities; preserve source authorization, transaction scope, event and failure semantics. Static acyclicity cannot replace runtime verification.
