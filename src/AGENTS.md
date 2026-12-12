# Source code decisions

- **MUST** For business behavior, locate the fact-owning Context from actual user journeys and resolve existing operations through their stable Operation ID and public contract before locating implementation symbols; read its `CONTEXT.md`, relevant `language.md` and affected callers. Update source charters and entry/verification evidence when business rules or delivery status change.
- **MUST** Allocate responsibilities by invariant: Domain decides legal transitions; Application coordinates use cases and Ports; Infrastructure implements I/O; Bootstrap composes transactions and dependencies; Routes wire transport; App composes interaction. Follow the [source guide](README.md) and [current matrix](../docs/development/architecture.md).
- **MUST NOT** Convert effects that need no deferral into events.
- **SHOULD** Prefer named entry points and pinned native capabilities.
- **MUST** Require actual consumers for shared components and one data path per query scope; account for identity changes, cancellation, replay and unconfirmed outcomes in asynchronous writes, subscriptions and external effects.
- **MUST** Preserve original error diagnostics; transmit only disclosable information across processes.
- **MUST NOT** Catch errors outside authorization, security, protocol, cleanup or recoverable-handling boundaries.
- **MUST** When changing public symbols or Operation IDs, verify affected consumers, public contracts and generated inventories; preserve published commitments unless an explicitly authorized breaking change is verified.
- **MUST** Select named checks or precise cases by root rules and impact: dependency/contract changes use `pnpm check:architecture`, types use `pnpm typecheck`, browser reachability changes verify official build and bundle. [Checks](../docs/development/ast.md)
- **MUST** Consult the [Domain Map](contexts/domain-map.md) before adding business capabilities, deciding/changing Context boundaries or cross-context collaboration. Locate owners through the [domain document index](contexts/README.md#領域文件閱讀索引); update the map for strategic boundary changes and read charters, vocabulary, models and Ports as needed.
- **MUST NOT** Substitute the map for named contracts, source rules or import allowlists.

## Dependency inversion and transaction governance

- **MUST** Apply axioms through the distinct responsibilities and static dependency matrices of [Core](core/AGENTS.md), [Contexts](contexts/AGENTS.md), [Bootstrap](bootstrap/AGENTS.md) and [Infrastructure](infrastructure/AGENTS.md). Define invariants before Ports and technology.
- **MUST** Select the transaction executor by a single consistency boundary. Strongly consistent cross-Context operations share one opaque Transaction Scope through source Ports. Authorization, race conditions and necessary writes cannot be split into non-atomic transactions.
- **MUST** Reuse Core's technology-neutral transaction protocol and Infrastructure's shared execution mechanism for new or refactored transaction entry points. If a shared contract is missing, establish and verify it with actual consumers first. Do not build a separate transaction framework per Context.
- **MUST** Progressively converge existing direct native transaction entry points per the existing transaction baseline; do not add or expand exceptions.

## Code comments

- **MUST** Document new or changed public TypeScript APIs using [TSDoc](https://tsdoc.org/)-compliant `/** ... */` comments covering purpose, usage contract and applicable limitations. Write and review per the [comment and style rules](../docs/development/typescript.md#註釋與風格規範).
